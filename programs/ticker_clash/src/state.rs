use anchor_lang::prelude::*;

pub const SEATS: usize = 4;
pub const DECK_SIZE: usize = 24;
pub const HAND_SIZE: usize = DECK_SIZE / SEATS; // 6 cards per deal
pub const MIN_ROUNDS: u8 = 6;
pub const MAX_ROUNDS: u8 = 30;
pub const NONE: u8 = u8::MAX;

/// One token card snapshotted from CoinGecko at match start (32 bytes).
/// Percentages are stored in basis points (12.34% = 1234) to avoid floats on-chain.
/// Vol/MCap % is computed deterministically on-chain from `volume_usd` and `market_cap_usd`.
#[derive(
    AnchorSerialize, AnchorDeserialize, Clone, Copy, Default, PartialEq, Eq, Debug, InitSpace,
)]
pub struct Card {
    pub symbol: [u8; 8],     // ASCII uppercase, zero-padded
    pub change_24h_bps: i32, // e.g. +1425 = +14.25%
    pub change_7d_bps: i32,  // e.g. -680  = -6.80%
    pub volume_usd: u64,     // whole USD
    pub market_cap_usd: u64, // whole USD
}

#[derive(
    AnchorSerialize, AnchorDeserialize, Clone, Copy, Default, PartialEq, Eq, Debug, InitSpace,
)]
pub enum Stat {
    #[default]
    Change24h,
    Change7d,
    Volume,
    MarketCap,
    VolMcap,
}

#[derive(
    AnchorSerialize, AnchorDeserialize, Clone, Copy, Default, PartialEq, Eq, Debug, InitSpace,
)]
pub enum StatMode {
    #[default]
    BalancedVolMcap, // 24h %, 7d %, Vol/MCap %, Market Cap
    ClassicVolume,   // 24h %, 7d %, Volume, Market Cap
    AllFiveBlitz,    // All 5 stats
}

impl StatMode {
    pub fn pool(&self) -> &'static [Stat] {
        match self {
            StatMode::BalancedVolMcap => &[
                Stat::Change24h,
                Stat::Change7d,
                Stat::VolMcap,
                Stat::MarketCap,
            ],
            StatMode::ClassicVolume => &[
                Stat::Change24h,
                Stat::Change7d,
                Stat::Volume,
                Stat::MarketCap,
            ],
            StatMode::AllFiveBlitz => &[
                Stat::Change24h,
                Stat::Change7d,
                Stat::VolMcap,
                Stat::Volume,
                Stat::MarketCap,
            ],
        }
    }
}

#[derive(
    AnchorSerialize, AnchorDeserialize, Clone, Copy, Default, PartialEq, Eq, Debug, InitSpace,
)]
pub enum GameMode {
    #[default]
    Rounds, // Configurable 6..=30 rounds with auto-redeals
    Sets,   // Each 6-card deal is 1 Set; first seat to `sets_to_win` wins
}

#[derive(
    AnchorSerialize, AnchorDeserialize, Clone, Copy, Default, PartialEq, Eq, Debug, InitSpace,
)]
pub enum MatchStatus {
    #[default]
    Lobby,
    Playing,
    Finished,
}

/// Single-account game state designed for MagicBlock Ephemeral Rollups.
/// Includes `session_key` so gameplay moves run with zero wallet popups on ER or Devnet.
#[account]
#[derive(InitSpace, Default)]
pub struct Match {
    pub authority: Pubkey,
    pub session_key: Pubkey, // Authorized ephemeral signer for Seat 0 (zero-popup gameplay)
    pub match_id: u64,
    pub bump: u8,
    pub status: MatchStatus,

    // Configurable match settings
    pub game_mode: GameMode,
    pub stat_mode: StatMode,
    pub target_rounds: u8, // 6..=30
    pub sets_to_win: u8,   // 1..=5

    // Seats
    pub players: [Pubkey; SEATS],
    pub seat_taken: [bool; SEATS],
    pub is_bot: [bool; SEATS],

    // Deck & single-use hand slots (6 cards max per deal)
    pub deck: [Card; DECK_SIZE],
    pub hands: [[u8; HAND_SIZE]; SEATS],
    pub hand_len: [u8; SEATS],
    pub table: [u8; SEATS],
    pub pot: [u8; DECK_SIZE],
    pub pot_len: u8,

    // Vaults & Set scoring
    pub set_vault: [u16; SEATS],     // Points captured in current deal/set
    pub total_vault: [u16; SEATS],   // Cumulative points captured across match
    pub set_24h_sum: [i64; SEATS],   // Tiebreak sum of 24h bps in current set
    pub total_24h_sum: [i64; SEATS], // Tiebreak sum of 24h bps across match
    pub set_wins: [u8; SEATS],
    pub current_set: u8,
    pub deal_number: u8,

    // Round state & casino chips
    pub contenders: [bool; SEATS],
    pub war_depth: u8,
    pub round: u8,
    pub stat: Stat,
    pub swap_used: [bool; SEATS],
    pub double_used: [bool; SEATS],
    pub double_active: [bool; SEATS],

    // Telemetry for frontend reveal animations
    pub last_table: [u8; SEATS],
    pub last_stat: Stat,
    pub last_winner: u8,
    pub last_set_winner: u8,

    // Verifiable randomness state (seed from MagicBlock VRF)
    pub seed: [u8; 32],
    pub rng_counter: u32,

    pub winner: u8,
    pub recorded: bool,
}

/// Per-wallet on-chain profile for the Ticker Clash Devnet Leaderboard & Ownership Badges.
#[account]
#[derive(InitSpace, Default)]
pub struct PlayerProfile {
    pub player: Pubkey,
    pub wins: u32,
    pub matches_played: u32,
    pub best_vault_score: u16,
    pub badge_tier: u8, // 0=Challenger, 1=Bronze(1+), 2=Silver(3+), 3=Gold(10+)
    pub bump: u8,
}
