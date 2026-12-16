import { Connection, PublicKey } from "@solana/web3.js";

export const DEVNET_RPC =
  process.env.NEXT_PUBLIC_RPC_URL || "https://api.devnet.solana.com";
export const MAGICBLOCK_ER_RPC =
  process.env.NEXT_PUBLIC_ER_RPC_URL || "https://devnet-eu.magicblock.app";
export const PROGRAM_ID_STR =
  process.env.NEXT_PUBLIC_PROGRAM_ID ||
  "EDWtsHiQ48jTSTXymdbr7kE6RQXMAVBDg38tALnBnrXP";

export const DELEGATION_PROGRAM_ID = new PublicKey("DELeGGvXpWV2fqJUhqcF5ZSYMS4JTLjteaAMARRSaeSh");
export const MAGIC_PROGRAM_ID = new PublicKey("Magic11111111111111111111111111111111111111");
export const MAGIC_CONTEXT_ID = new PublicKey("MagicContext1111111111111111111111111111111");
export const VRF_PROGRAM_ID = new PublicKey("Vrf1RNUjXmQGjmQrQLvJHs9SNkvDJEsRVFPkfSQUwGz");
export const VRF_DEFAULT_QUEUE = new PublicKey("Cuj97ggrhhidhbu39TijNVqE74xvKJ69gDervRUXAxGh");
export const VRF_EPHEMERAL_QUEUE = new PublicKey("5hBR571xnXppuCPveTrctfTU7tJLSN94nq7kv7FRK5Tc");
export const SLOT_HASHES_SYSVAR = new PublicKey("SysvarS1otHashes111111111111111111111111111");
export const MAGICBLOCK_ER_VALIDATOR = new PublicKey(
  process.env.NEXT_PUBLIC_ER_VALIDATOR || "MEUGGrYPxKk17hCr7wpT6s8dtNokZj5U2L57vjYMS8e"
);

export const getProgramId = () => new PublicKey(PROGRAM_ID_STR);
export const getDevnetConnection = () => new Connection(DEVNET_RPC, "confirmed");
export const getEphemeralRollupConnection = () => new Connection(MAGICBLOCK_ER_RPC, "confirmed");

export function deriveMatchPda(authority: PublicKey, matchId: number): [PublicKey, number] {
  const buf = Buffer.alloc(8);
  buf.writeBigUInt64LE(BigInt(matchId));
  return PublicKey.findProgramAddressSync([Buffer.from("match"), authority.toBuffer(), buf], getProgramId());
}
export function deriveProfilePda(player: PublicKey): [PublicKey, number] {
  return PublicKey.findProgramAddressSync([Buffer.from("profile"), player.toBuffer()], getProgramId());
}
export function deriveDelegationPdas(pda: PublicKey) {
  const [buffer] = PublicKey.findProgramAddressSync([Buffer.from("buffer"), pda.toBuffer()], getProgramId());
  const [record] = PublicKey.findProgramAddressSync([Buffer.from("delegation"), pda.toBuffer()], DELEGATION_PROGRAM_ID);
  const [metadata] = PublicKey.findProgramAddressSync([Buffer.from("delegation-metadata"), pda.toBuffer()], DELEGATION_PROGRAM_ID);
  return { buffer, record, metadata };
}
export function deriveProgramIdentityPda(): [PublicKey, number] {
  return PublicKey.findProgramAddressSync([Buffer.from("identity")], getProgramId());
}
export function shortenWallet(address: string): string {
  return address.length <= 10 ? address : `${address.slice(0, 4)}…${address.slice(-4)}`;
}
