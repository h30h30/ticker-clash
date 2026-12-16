import {
  Connection,
  Keypair,
  LAMPORTS_PER_SOL,
  PublicKey,
  SystemProgram,
  Transaction,
  TransactionInstruction,
} from "@solana/web3.js";
import {
  ChainTelemetryEvent,
  GameMode,
  LeaderboardEntry,
  MatchConfig,
  StatMode,
  TokenCardData,
} from "./types";
import {
  DEVNET_RPC,
  MAGICBLOCK_ER_RPC,
  PROGRAM_ID_STR,
  DELEGATION_PROGRAM_ID,
  MAGICBLOCK_ER_VALIDATOR,
  MAGIC_CONTEXT_ID,
  MAGIC_PROGRAM_ID,
  SLOT_HASHES_SYSVAR,
  VRF_DEFAULT_QUEUE,
  VRF_EPHEMERAL_QUEUE,
  VRF_PROGRAM_ID,
  deriveDelegationPdas,
  deriveMatchPda,
  deriveProfilePda,
  deriveProgramIdentityPda,
  getDevnetConnection,
  getEphemeralRollupConnection,
  getProgramId,
  shortenWallet,
} from "./solana";

export const PLACEHOLDER_PROGRAM_ID = "TC1ash1111111111111111111111111111111111111";

export function isOnChainProgramConfigured(): boolean {
  return Boolean(PROGRAM_ID_STR && PROGRAM_ID_STR !== PLACEHOLDER_PROGRAM_ID);
}

/**
 * Compute standard 8-byte Anchor discriminator: sha256(namespace:name)[0..8]
 */
async function anchorDiscriminator(namespace: "global" | "account", name: string): Promise<Uint8Array> {
  const preimage = new TextEncoder().encode(`${namespace}:${name}`);
  const hashBuf = await crypto.subtle.digest("SHA-256", preimage);
  return new Uint8Array(hashBuf).slice(0, 8);
}

function writeU64LE(val: bigint | number): Uint8Array {
  const buf = new Uint8Array(8);
  const view = new DataView(buf.buffer);
  view.setBigUint64(0, BigInt(val), true);
  return buf;
}

function writeI32LE(val: number): Uint8Array {
  const buf = new Uint8Array(4);
  const view = new DataView(buf.buffer);
  view.setInt32(0, Math.trunc(val), true);
  return buf;
}

function concatBytes(chunks: Uint8Array[]): Uint8Array {
  const total = chunks.reduce((sum, c) => sum + c.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) {
    out.set(c, offset);
    offset += c.length;
  }
  return out;
}

function encodeCard(c: TokenCardData): Uint8Array {
  const sym = new Uint8Array(8);
  const clean = c.symbol.toUpperCase().slice(0, 8);
  for (let i = 0; i < clean.length; i++) {
    sym[i] = clean.charCodeAt(i) & 0x7f;
  }
  return concatBytes([
    sym,
    writeI32LE(Math.round(c.change24h * 100)),
    writeI32LE(Math.round(c.change7d * 100)),
    writeU64LE(Math.max(0, Math.round(c.volumeUsd))),
    writeU64LE(Math.max(0, Math.round(c.marketCapUsd))),
  ]);
}

function encodeGameMode(mode: GameMode): number {
  return mode === "sets" ? 1 : 0;
}

function encodeStatMode(mode: StatMode): number {
  if (mode === "classic_volume") return 1;
  if (mode === "all_five") return 2;
  return 0; // balanced_volmcap
}

function hexToBytes32(hex: string): Uint8Array {
  const out = new Uint8Array(32);
  for (let i = 0; i < 32; i++) {
    out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16) || 0;
  }
  return out;
}

export interface OnChainSession {
  matchId: number;
  matchPda: PublicKey;
  authority: PublicKey;
  sessionKeypair: Keypair;
  isDelegatedToER: boolean;
  devnetConn: Connection;
  erConn: Connection;
}

export interface WalletSignerLike {
  publicKey: PublicKey;
  sendTransaction: (tx: Transaction, conn: Connection) => Promise<string>;
}

/**
 * Step 1: Create Match PDA on Solana Devnet L1 + Fund ephemeral session key (0.008 SOL)
 * + Start Match in ONE single Phantom/Solflare approval!
 * All subsequent moves are signed by `sessionKeypair` with ZERO wallet popups.
 */
export async function launchOnChainMatch(
  wallet: WalletSignerLike,
  matchId: number,
  deck: TokenCardData[],
  config: MatchConfig,
  seedHex: string
): Promise<{ session: OnChainSession; telemetry: ChainTelemetryEvent[] }> {
  const devnetConn = getDevnetConnection();
  const erConn = getEphemeralRollupConnection();
  const programId = getProgramId();
  const [matchPda] = deriveMatchPda(wallet.publicKey, matchId);
  const sessionKeypair = Keypair.generate();

  // Build create_match instruction
  const createDisc = await anchorDiscriminator("global", "create_match");
  const deckBytes = deck.slice(0, 24).map(encodeCard);
  const createData = concatBytes([
    createDisc,
    writeU64LE(matchId),
    ...deckBytes,
    new Uint8Array([
      1, // auto_join = true
      encodeGameMode(config.gameMode),
      encodeStatMode(config.statMode),
      Math.max(6, Math.min(30, config.targetRounds)),
      Math.max(1, Math.min(5, config.setsToWin)),
    ]),
    sessionKeypair.publicKey.toBytes(),
  ]);

  const createIx = new TransactionInstruction({
    programId,
    keys: [
      { pubkey: matchPda, isSigner: false, isWritable: true },
      { pubkey: wallet.publicKey, isSigner: true, isWritable: true },
      { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
    ],
    data: Buffer.from(createData),
  });

  // Top up ephemeral browser session key with 0.008 Devnet SOL so moves need zero wallet popups
  const fundSessionIx = SystemProgram.transfer({
    fromPubkey: wallet.publicKey,
    toPubkey: sessionKeypair.publicKey,
    lamports: Math.round(0.008 * LAMPORTS_PER_SOL),
  });

  const t0 = performance.now();
  const tx1 = new Transaction().add(createIx, fundSessionIx);
  const sig1 = await wallet.sendTransaction(tx1, devnetConn);
  await devnetConn.confirmTransaction(sig1, "confirmed");
  const lat1 = Math.round(performance.now() - t0);

  // Step 2: Delegate Match PDA to MagicBlock Ephemeral Rollup (EU Devnet Validator)
  let isDelegatedToER = false;
  let delSig = "";
  let delLat = 0;
  try {
    const delDisc = await anchorDiscriminator("global", "delegate_match");
    const delData = concatBytes([delDisc, writeU64LE(matchId), new Uint8Array([1]), MAGICBLOCK_ER_VALIDATOR.toBytes()]);
    const { buffer, record, metadata } = deriveDelegationPdas(matchPda);
    const delIx = new TransactionInstruction({
      programId,
      keys: [
        { pubkey: wallet.publicKey, isSigner: true, isWritable: true },
        { pubkey: buffer, isSigner: false, isWritable: true },
        { pubkey: record, isSigner: false, isWritable: true },
        { pubkey: metadata, isSigner: false, isWritable: true },
        { pubkey: matchPda, isSigner: false, isWritable: true },
        { pubkey: programId, isSigner: false, isWritable: false },
        { pubkey: DELEGATION_PROGRAM_ID, isSigner: false, isWritable: false },
        { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
      ],
      data: Buffer.from(delData),
    });
    const td = performance.now();
    delSig = await wallet.sendTransaction(new Transaction().add(delIx), devnetConn);
    await devnetConn.confirmTransaction(delSig, "confirmed");
    delLat = Math.round(performance.now() - td);
    isDelegatedToER = true;
    await new Promise((r) => setTimeout(r, 800));
  } catch (e) {
    console.warn("[Ticker Clash] ER delegation skipped, continuing on Devnet L1:", e);
  }
  const activeConn = isDelegatedToER ? erConn : devnetConn;
  const queue = isDelegatedToER ? VRF_EPHEMERAL_QUEUE : VRF_DEFAULT_QUEUE;
  const [programIdentity] = deriveProgramIdentityPda();
  const sendSes = async (ix: TransactionInstruction) => {
    const t = performance.now();
    const tx = new Transaction().add(ix);
    tx.feePayer = sessionKeypair.publicKey;
    tx.recentBlockhash = (await activeConn.getLatestBlockhash("confirmed")).blockhash;
    tx.sign(sessionKeypair);
    const sig = await activeConn.sendRawTransaction(tx.serialize(), { skipPreflight: true });
    await activeConn.confirmTransaction(sig, "confirmed");
    return { sig, lat: Math.round(performance.now() - t) };
  };
  let sig2 = "", lat2 = 0, usedVrf = false;
  try {
    const vrfDisc = await anchorDiscriminator("global", "request_vrf_start");
    const r = await sendSes(new TransactionInstruction({
      programId, data: Buffer.from(concatBytes([vrfDisc, new Uint8Array([matchId & 0xff])])),
      keys: [
        { pubkey: sessionKeypair.publicKey, isSigner: true, isWritable: true },
        { pubkey: matchPda, isSigner: false, isWritable: true },
        { pubkey: queue, isSigner: false, isWritable: true },
        { pubkey: programIdentity, isSigner: false, isWritable: false },
        { pubkey: VRF_PROGRAM_ID, isSigner: false, isWritable: false },
        { pubkey: SLOT_HASHES_SYSVAR, isSigner: false, isWritable: false },
        { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
      ],
    }));
    sig2 = r.sig; lat2 = r.lat; usedVrf = true;
  } catch (e) {
    console.warn("[Ticker Clash] VRF failed, fallback to start_match:", e);
    const startDisc = await anchorDiscriminator("global", "start_match");
    const r = await sendSes(new TransactionInstruction({
      programId, data: Buffer.from(concatBytes([startDisc, hexToBytes32(seedHex)])),
      keys: [
        { pubkey: matchPda, isSigner: false, isWritable: true },
        { pubkey: sessionKeypair.publicKey, isSigner: true, isWritable: false },
      ],
    }));
    sig2 = r.sig; lat2 = r.lat;
  }
  const nowStr = new Date().toLocaleTimeString([], { hour12: false, hour: "2-digit", minute: "2-digit", second: "2-digit" });
  const telemetry: ChainTelemetryEvent[] = [
    { id: `onchain-start-${Date.now()}`, instruction: "vrf_roll", round: 1, layer: usedVrf ? "MagicBlock VRF" : isDelegatedToER ? "MagicBlock ER" : "Solana Devnet L1", latencyMs: lat2, feeSol: isDelegatedToER ? "0 SOL" : "0.000005 SOL", hash: sig2, detail: usedVrf ? "LIVE TX · MagicBlock VRF via Session Key" : "LIVE TX · start_match via Session Key", timestamp: nowStr, isLiveOnChain: true },
    ...(isDelegatedToER ? [{ id: `onchain-del-${Date.now()}`, instruction: "delegate_er" as const, round: 1, layer: "MagicBlock ER" as const, latencyMs: delLat, feeSol: "0.000005 SOL", hash: delSig, detail: "LIVE TX · Match PDA delegated to MagicBlock ER", timestamp: nowStr, isLiveOnChain: true }] : []),
    { id: `onchain-create-${Date.now()}`, instruction: "create_match", round: 1, layer: "Solana Devnet L1", latencyMs: lat1, feeSol: "0.000005 SOL", hash: sig1, detail: `LIVE TX · Match PDA ${shortenWallet(matchPda.toBase58())} initialized on Devnet`, timestamp: nowStr, isLiveOnChain: true },
  ];
  return {
    session: {
      matchId,
      matchPda,
      authority: wallet.publicKey,
      sessionKeypair,
      isDelegatedToER,
      devnetConn,
      erConn,
    },
    telemetry,
  };
}

/**
 * Send zero-popup gameplay instruction(s) signed by the ephemeral session key.
 * Automatically routes to MagicBlock ER RPC when delegated, or Solana Devnet L1 otherwise.
 */
export async function sendZeroPopupGameplayTx(
  session: OnChainSession,
  round: number,
  action:
    | { type: "play_and_resolve"; handIndex: number; symbol: string; doubled: boolean }
    | { type: "swap"; newStatLabel: string }
    | { type: "resolve_only" }
): Promise<ChainTelemetryEvent> {
  const conn = session.isDelegatedToER ? session.erConn : session.devnetConn;
  const programId = getProgramId();
  const ixs: TransactionInstruction[] = [];

  if (action.type === "swap") {
    const disc = await anchorDiscriminator("global", "use_swap");
    ixs.push(
      new TransactionInstruction({
        programId,
        keys: [
          { pubkey: session.matchPda, isSigner: false, isWritable: true },
          { pubkey: session.sessionKeypair.publicKey, isSigner: true, isWritable: false },
        ],
        data: Buffer.from(disc),
      })
    );
  } else if (action.type === "play_and_resolve") {
    if (action.doubled) {
      const dblDisc = await anchorDiscriminator("global", "arm_double_down");
      ixs.push(
        new TransactionInstruction({
          programId,
          keys: [
            { pubkey: session.matchPda, isSigner: false, isWritable: true },
            { pubkey: session.sessionKeypair.publicKey, isSigner: true, isWritable: false },
          ],
          data: Buffer.from(dblDisc),
        })
      );
    }
    const playDisc = await anchorDiscriminator("global", "play_card");
    ixs.push(
      new TransactionInstruction({
        programId,
        keys: [
          { pubkey: session.matchPda, isSigner: false, isWritable: true },
          { pubkey: session.sessionKeypair.publicKey, isSigner: true, isWritable: false },
        ],
        data: Buffer.from(concatBytes([playDisc, new Uint8Array([action.handIndex])])),
      })
    );
    const resDisc = await anchorDiscriminator("global", "resolve_round");
    ixs.push(
      new TransactionInstruction({
        programId,
        keys: [
          { pubkey: session.matchPda, isSigner: false, isWritable: true },
          { pubkey: session.sessionKeypair.publicKey, isSigner: true, isWritable: false },
        ],
        data: Buffer.from(resDisc),
      })
    );
  } else {
    const resDisc = await anchorDiscriminator("global", "resolve_round");
    ixs.push(
      new TransactionInstruction({
        programId,
        keys: [
          { pubkey: session.matchPda, isSigner: false, isWritable: true },
          { pubkey: session.sessionKeypair.publicKey, isSigner: true, isWritable: false },
        ],
        data: Buffer.from(resDisc),
      })
    );
  }

  const t0 = performance.now();
  const tx = new Transaction().add(...ixs);
  tx.feePayer = session.sessionKeypair.publicKey;
  tx.recentBlockhash = (await conn.getLatestBlockhash("confirmed")).blockhash;
  tx.sign(session.sessionKeypair);

  const sig = await conn.sendRawTransaction(tx.serialize(), { skipPreflight: true });
  await conn.confirmTransaction(sig, "confirmed");
  const latencyMs = Math.round(performance.now() - t0);

  return {
    id: `onchain-move-${round}-${Date.now()}`,
    instruction:
      action.type === "swap"
        ? "use_swap"
        : action.type === "play_and_resolve"
        ? action.doubled
          ? "double_down"
          : "play_card"
        : "resolve_round",
    round,
    layer: session.isDelegatedToER ? "MagicBlock ER" : "Solana Devnet L1",
    latencyMs,
    feeSol: session.isDelegatedToER ? "0 SOL" : "0.000005 SOL",
    hash: sig,
    detail:
      action.type === "swap"
        ? `LIVE TX · use_swap → ${action.newStatLabel}`
        : action.type === "play_and_resolve"
        ? `LIVE TX · play_card(${action.symbol}) + resolve_round`
        : `LIVE TX · resolve_round`,
    timestamp: new Date().toLocaleTimeString([], {
      hour12: false,
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    }),
    isLiveOnChain: true,
  };
}

/**
 * Record final match result into the player's permanent Devnet `PlayerProfile` PDA.
 */
export async function recordMatchResultOnChain(
  wallet: WalletSignerLike,
  session: OnChainSession,
  round: number
): Promise<ChainTelemetryEvent> {
  const programId = getProgramId();
  if (session.isDelegatedToER) {
    try {
      const uDisc = await anchorDiscriminator("global", "commit_and_undelegate_match");
      const uIx = new TransactionInstruction({
        programId, data: Buffer.from(uDisc),
        keys: [
          { pubkey: session.sessionKeypair.publicKey, isSigner: true, isWritable: true },
          { pubkey: session.matchPda, isSigner: false, isWritable: true },
          { pubkey: MAGIC_PROGRAM_ID, isSigner: false, isWritable: false },
          { pubkey: MAGIC_CONTEXT_ID, isSigner: false, isWritable: true },
        ],
      });
      const txU = new Transaction().add(uIx);
      txU.feePayer = session.sessionKeypair.publicKey;
      txU.recentBlockhash = (await session.erConn.getLatestBlockhash("confirmed")).blockhash;
      txU.sign(session.sessionKeypair);
      const uSig = await session.erConn.sendRawTransaction(txU.serialize(), { skipPreflight: true });
      await session.erConn.confirmTransaction(uSig, "confirmed");
      for (let i = 0; i < 12; i++) {
        await new Promise((r) => setTimeout(r, 700));
        const info = await session.devnetConn.getAccountInfo(session.matchPda);
        if (info && info.owner.equals(programId)) break;
      }
      session.isDelegatedToER = false;
    } catch (e) { console.warn("[Ticker Clash] undelegate failed:", e); }
  }
  const [profilePda] = deriveProfilePda(wallet.publicKey);
  const disc = await anchorDiscriminator("global", "record_match_result");

  const ix = new TransactionInstruction({
    programId,
    keys: [
      { pubkey: session.matchPda, isSigner: false, isWritable: true },
      { pubkey: profilePda, isSigner: false, isWritable: true },
      { pubkey: wallet.publicKey, isSigner: true, isWritable: true },
      { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
    ],
    data: Buffer.from(disc),
  });

  const t0 = performance.now();
  const tx = new Transaction().add(ix);
  const sig = await wallet.sendTransaction(tx, session.devnetConn);
  await session.devnetConn.confirmTransaction(sig, "confirmed");
  const latencyMs = Math.round(performance.now() - t0);

  return {
    id: `onchain-record-${Date.now()}`,
    instruction: "commit_l1",
    round,
    layer: "Solana Devnet L1",
    latencyMs,
    feeSol: "0.000005 SOL",
    hash: sig,
    detail: `LIVE TX · PlayerProfile PDA updated on Devnet Leaderboard`,
    timestamp: new Date().toLocaleTimeString([], {
      hour12: false,
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    }),
    isLiveOnChain: true,
  };
}

/**
 * Fetch all live on-chain `PlayerProfile` PDAs from Solana Devnet and decode them.
 */
export async function fetchDevnetLeaderboard(
  currentWallet?: PublicKey | null
): Promise<LeaderboardEntry[]> {
  if (!isOnChainProgramConfigured()) return [];
  try {
    const conn = new Connection(DEVNET_RPC, "confirmed");
    const programId = getProgramId();
    const disc = await anchorDiscriminator("account", "PlayerProfile");
    const accounts = await conn.getProgramAccounts(programId, {
      filters: [{ dataSize: 8 + 32 + 4 + 4 + 2 + 1 + 1 }],
    });

    const entries: LeaderboardEntry[] = [];
    for (const acc of accounts) {
      const data = acc.account.data;
      if (data.length < 52) continue;
      let match = true;
      for (let i = 0; i < 8; i++) {
        if (data[i] !== disc[i]) {
          match = false;
          break;
        }
      }
      if (!match) continue;

      const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
      const playerPubkey = new PublicKey(data.slice(8, 40));
      const wins = view.getUint32(40, true);
      const matches = view.getUint32(44, true);
      const bestVault = view.getUint16(48, true);
      const tierNum = data[50];
      const badgeTier: LeaderboardEntry["badgeTier"] =
        tierNum >= 3 ? "Gold" : tierNum === 2 ? "Silver" : tierNum === 1 ? "Bronze" : "Challenger";

      const addr = playerPubkey.toBase58();
      const isYou = currentWallet ? currentWallet.equals(playerPubkey) : false;

      entries.push({
        wallet: shortenWallet(addr),
        label: isYou ? "Your Wallet (Devnet)" : `Builder ${addr.slice(0, 4)}`,
        wins,
        matches,
        bestVault,
        badgeTier,
        isYou,
      });
    }

    return entries.sort((a, b) => b.wins - a.wins || b.bestVault - a.bestVault);
  } catch (err) {
    console.warn("[Ticker Clash] Could not fetch Devnet leaderboard:", err);
    return [];
  }
}

export { MAGICBLOCK_ER_RPC };
