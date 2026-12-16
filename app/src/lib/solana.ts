import { Connection, PublicKey } from "@solana/web3.js";

export const DEVNET_RPC =
  process.env.NEXT_PUBLIC_RPC_URL || "https://api.devnet.solana.com";

export const MAGICBLOCK_ER_RPC =
  process.env.NEXT_PUBLIC_ER_RPC_URL || "https://devnet.magicblock.app";

export const PROGRAM_ID_STR =
  process.env.NEXT_PUBLIC_PROGRAM_ID ||
  "TC1ash1111111111111111111111111111111111111";

export function getProgramId(): PublicKey {
  return new PublicKey(PROGRAM_ID_STR);
}

export function getDevnetConnection(): Connection {
  return new Connection(DEVNET_RPC, "confirmed");
}

export function getEphemeralRollupConnection(): Connection {
  return new Connection(MAGICBLOCK_ER_RPC, "confirmed");
}

/**
 * Derive the Match PDA matching Anchor:
 * seeds = [b"match", authority.key().as_ref(), &match_id.to_le_bytes()]
 */
export function deriveMatchPda(authority: PublicKey, matchId: number): [PublicKey, number] {
  const buf = Buffer.alloc(8);
  buf.writeBigUInt64LE(BigInt(matchId));
  return PublicKey.findProgramAddressSync(
    [Buffer.from("match"), authority.toBuffer(), buf],
    getProgramId()
  );
}

/**
 * Derive the PlayerProfile PDA matching Anchor:
 * seeds = [b"profile", player.key().as_ref()]
 */
export function deriveProfilePda(player: PublicKey): [PublicKey, number] {
  return PublicKey.findProgramAddressSync(
    [Buffer.from("profile"), player.toBuffer()],
    getProgramId()
  );
}

export function shortenWallet(address: string): string {
  if (address.length <= 10) return address;
  return `${address.slice(0, 4)}…${address.slice(-4)}`;
}
