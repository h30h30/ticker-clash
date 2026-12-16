export type StatKey = "change24h" | "change7d" | "volumeUsd" | "marketCapUsd" | "volMcapPct";

export type StatMode = "balanced_volmcap" | "classic_volume" | "all_five";

export type GameMode = "rounds" | "sets";

export type DeckTheme = "full" | "solana" | "meme";

export interface MatchConfig {
  gameMode: GameMode;
  statMode: StatMode;
  deckTheme: DeckTheme;
  targetRounds: number; // 6..30 (used in rounds mode)
  setsToWin: number;    // 2 (Bo3) or 3 (Bo5) (used in sets mode)
}

export interface TokenCardData {
  id: string;
  symbol: string;
  name: string;
  image: string;
  currentPrice?: number;
  marketCapRank?: number | null;
  change24h: number;
  change7d: number;
  volumeUsd: number;
  marketCapUsd: number;
  volMcapPct: number;
  isTrending: boolean;
  accent: string;
  sparkline: number[];
}

export interface DeckResponse {
  source: "coingecko-analyst" | "coingecko-demo" | "fallback";
  theme: DeckTheme;
  fetchedAt: string;
  cards: TokenCardData[];
}

export interface SeatInfo {
  seat: number;
  name: string;
  title: string;
  personality: string;
  isBot: boolean;
  avatarColor: string;
}

export type MatchPhase =
  | "lobby"
  | "selecting"
  | "revealing"
  | "war"
  | "intermission"
  | "finished";

export interface SeatStats {
  roundsWon: number;
  setRoundsWon: number;
  warsWon: number;
  cardsCaptured: number;
  setCardsCaptured: number;
  doubleWins: number;
  doubleLosses: number;
  net24hPct: number;
  setNet24hPct: number;
  bestCardIndex: number | null;
  bestCardSymbol: string | null;
  bestCardStatLabel: string | null;
  bestCardValue: string | null;
  bestPotWon: number;
  winStreak: number;
  bestStreak: number;
}

export interface RevealOutcome {
  winnerSeat: number | null; // null if entering WAR
  tiedSeats: number[];
  isWarTrigger: boolean;
  winningValue: string;
  winningSymbol: string;
  potSize: number;
  effectiveWinnerPoints: number;
  winnerDoubled: boolean;
}

export interface IntermissionSummary {
  kind: "set_complete" | "deal_complete";
  title: string;
  subtitle: string;
  leaderSeat: number;
  setNumber: number;
  dealNumber: number;
  completedRound: number;
}

export interface ChainTelemetryEvent {
  id: string;
  instruction: "create_match" | "delegate_er" | "vrf_roll" | "play_card" | "use_swap" | "double_down" | "resolve_round" | "commit_l1";
  round: number;
  layer: "Solana Devnet L1" | "MagicBlock ER" | "MagicBlock VRF";
  latencyMs: number;
  feeSol: string;
  hash: string;
  detail: string;
  timestamp: string;
  isLiveOnChain?: boolean;
}

export interface TrophyCard {
  trophyId: string;
  earnedAt: string;
  matchId: number;
  wallet: string;
  deckTheme: DeckTheme;
  gameMode: GameMode;
  statMode: StatMode;
  badgeTier: "Gold" | "Silver" | "Bronze";
  vaultScore: number;
  winningStatLabel: string;
  winningStatValue: string;
  card: TokenCardData;
}

export interface RoundLogEntry {
  round: number;
  setNumber: number;
  stat: StatKey;
  winnerSeat: number | null;
  winnerName: string;
  winningSymbol: string;
  winningValue: string;
  cardsWon: number;
  wasWar: boolean;
  wasDoubled?: boolean;
  setAwarded?: boolean;
}

export interface GameState {
  matchId: number;
  config: MatchConfig;
  phase: MatchPhase;
  deck: TokenCardData[];
  hands: number[][];
  table: (number | null)[];
  pot: number[];
  setVault: number[];
  totalVault: number[];
  set24hSum: number[];
  total24hSum: number[];
  setWins: number[];
  seatStats: SeatStats[];
  currentSet: number;
  dealNumber: number;
  contenders: boolean[];
  warDepth: number;
  round: number;
  stat: StatKey;
  swapUsed: boolean[];
  doubleUsed: boolean[];     // 1x 2x Double Down chip per match (refreshes per Set)
  doubleActive: boolean[];   // Which seats have 2x Raise active on the current round
  botActionNote: string | null; // e.g., "QUANT BOT spent Brass Swap!" or "DEGEN BOT raised 2x!"
  lastRoundWinner: number | null;
  lastWinningCard: number | null;
  lastSetBanner: string | null;
  intermission: IntermissionSummary | null;
  winner: number | null;
  vrfSeedHex: string;
  rngCounter: number;
  telemetry: ChainTelemetryEvent[];
  logs: RoundLogEntry[];
}

export interface LeaderboardEntry {
  wallet: string;
  label: string;
  wins: number;
  matches: number;
  bestVault: number;
  badgeTier: "Gold" | "Silver" | "Bronze" | "Challenger";
  isYou?: boolean;
}
