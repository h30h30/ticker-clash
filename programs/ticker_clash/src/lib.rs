use anchor_lang::prelude::*;
use ephemeral_rollups_sdk::anchor::{commit, delegate, ephemeral, vrf, vrf_callback};
use ephemeral_rollups_sdk::cpi::DelegateConfig;
use ephemeral_rollups_sdk::ephem::MagicIntentBundleBuilder;
use ephemeral_rollups_sdk::vrf::instructions::{create_request_randomness_ix_const, RequestRandomnessParams};
use ephemeral_rollups_sdk::vrf::types::SerializableAccountMeta;


pub mod logic;
pub mod state;

use state::*;

// Replaced automatically when running `anchor keys sync`
declare_id!("EDWtsHiQ48jTSTXymdbr7kE6RQXMAVBDg38tALnBnrXP");

#[ephemeral]
#[program]
pub mod ticker_clash {
    use super::*;

    /// Create a Match PDA with 24 snapshotted CoinGecko cards, configurable mode,
    /// and an optional ephemeral `session_key` for zero-popup real-time gameplay.
    pub fn create_match(
        ctx: Context<CreateMatch>,
        match_id: u64,
        deck: [Card; DECK_SIZE],
        auto_join: bool,
        game_mode: GameMode,
        stat_mode: StatMode,
        target_rounds: u8,
        sets_to_win: u8,
        session_key: Pubkey,
    ) -> Result<()> {
        require!(
            target_rounds >= MIN_ROUNDS && target_rounds <= MAX_ROUNDS,
            GameError::InvalidRoundCount
        );
        require!(sets_to_win >= 1 && sets_to_win <= 5, GameError::InvalidSetCount);

        let m = &mut ctx.accounts.game;
        m.authority = ctx.accounts.authority.key();
        m.session_key = session_key;
        m.match_id = match_id;
        m.bump = ctx.bumps.game;
        m.game_mode = game_mode;
        m.stat_mode = stat_mode;
        m.target_rounds = target_rounds;
        m.sets_to_win = sets_to_win;
        m.deck = deck;
        m.table = [NONE; SEATS];
        m.last_table = [NONE; SEATS];
        m.winner = NONE;
        m.last_winner = NONE;
        m.last_set_winner = NONE;
        m.status = MatchStatus::Lobby;

        if auto_join {
            m.join(ctx.accounts.authority.key())?;
        }
        Ok(())
    }

    pub fn join_match(ctx: Context<JoinMatch>) -> Result<()> {
        let key = ctx.accounts.player.key();
        ctx.accounts.game.join(key)
    }
    pub fn delegate_match(ctx: Context<DelegateMatch>, match_id: u64, validator: Option<Pubkey>) -> Result<()> {
        let k = ctx.accounts.payer.key();
        let b = match_id.to_le_bytes();
        ctx.accounts.delegate_pda(&ctx.accounts.payer, &[b"match", k.as_ref(), &b], DelegateConfig { commit_frequency_ms: 30_000, validator })?;
        Ok(())
    }
    pub fn callback_vrf_start(ctx: Context<CallbackVrfStart>, randomness: [u8; 32]) -> Result<()> {
        ctx.accounts.game.start(randomness)
    }

    /// Starts the match, fills empty seats with bots, shuffles & deals Round 1.
    /// Accepts either `authority` or the registered `session_key`.
    pub fn start_match(ctx: Context<StartMatch>, seed: [u8; 32]) -> Result<()> {
        require!(
            ctx.accounts.game.is_authorized_operator(&ctx.accounts.authority.key()),
            GameError::Unauthorized
        );
        ctx.accounts.game.start(seed)
    }

    pub fn play_card(ctx: Context<PlayerAction>, hand_index: u8) -> Result<()> {
        let key = ctx.accounts.player.key();
        let game = &mut ctx.accounts.game;
        let seat = game.seat_of(&key)?;
        game.play_card(seat, hand_index as usize)
    }

    pub fn arm_double_down(ctx: Context<PlayerAction>) -> Result<()> {
        let key = ctx.accounts.player.key();
        let game = &mut ctx.accounts.game;
        let seat = game.seat_of(&key)?;
        game.arm_double_down(seat)
    }

    pub fn use_swap(ctx: Context<PlayerAction>) -> Result<()> {
        let key = ctx.accounts.player.key();
        let game = &mut ctx.accounts.game;
        let seat = game.seat_of(&key)?;
        game.use_swap(seat)
    }

    pub fn resolve_round(ctx: Context<ResolveRound>) -> Result<()> {
        ctx.accounts.game.resolve_round()
    }
    pub fn commit_and_undelegate_match(ctx: Context<CommitMatch>) -> Result<()> {
        require!(ctx.accounts.game.is_authorized_operator(&ctx.accounts.payer.key()), GameError::Unauthorized);
        ctx.accounts.game.exit(&crate::ID)?;
        MagicIntentBundleBuilder::new(
            ctx.accounts.payer.to_account_info(),
            ctx.accounts.magic_context.to_account_info(),
            ctx.accounts.magic_program.to_account_info(),
        ).commit_and_undelegate(&[ctx.accounts.game.to_account_info()]).build_and_invoke()?;
        Ok(())
    }
    pub fn request_vrf_start(ctx: Context<RequestVrfStart>, client_seed: u8) -> Result<()> {
        require!(ctx.accounts.game.is_authorized_operator(&ctx.accounts.payer.key()), GameError::Unauthorized);
        require!(ctx.accounts.game.status == MatchStatus::Lobby, GameError::NotInLobby);
        const PID: Pubkey = ephemeral_rollups_sdk::vrf::consts::program_identity_pubkey(&crate::ID);
        let mut seed = [0u8; 32];
        seed[0] = client_seed;
        seed[1..9].copy_from_slice(&ctx.accounts.game.match_id.to_le_bytes());
        let ix = create_request_randomness_ix_const(RequestRandomnessParams {
            payer: ctx.accounts.payer.key(), oracle_queue: ctx.accounts.oracle_queue.key(),
            callback_program_id: crate::ID, callback_discriminator: instruction::CallbackVrfStart::DISCRIMINATOR.to_vec(),
            caller_seed: seed, callback_args: None,
            accounts_metas: Some(vec![SerializableAccountMeta { pubkey: ctx.accounts.game.key(), is_signer: false, is_writable: true }]),
        }, PID);
        ctx.accounts.invoke_signed_vrf(&ctx.accounts.payer.to_account_info(), &ix)?;
        Ok(())
    }

    /// Permanently records a finished match into the player's Devnet Leaderboard Profile
    /// and upgrades their ownership badge tier.
    pub fn record_match_result(ctx: Context<RecordMatchResult>) -> Result<()> {
        let game = &mut ctx.accounts.game;
        require!(game.status == MatchStatus::Finished, GameError::NotFinished);
        require!(!game.recorded, GameError::AlreadyRecorded);

        let player_key = ctx.accounts.player.key();
        let seat = game.seat_of(&player_key)?;
        let won = game.winner as usize == seat;
        let vault_score = game.total_vault[seat];

        let profile = &mut ctx.accounts.profile;
        if profile.player == Pubkey::default() {
            profile.player = player_key;
            profile.bump = ctx.bumps.profile;
        }
        profile.matches_played = profile.matches_played.saturating_add(1);
        if won {
            profile.wins = profile.wins.saturating_add(1);
        }
        if vault_score > profile.best_vault_score {
            profile.best_vault_score = vault_score;
        }
        profile.badge_tier = match profile.wins {
            0 => 0,
            1..=2 => 1,
            3..=9 => 2,
            _ => 3,
        };

        game.recorded = true;
        Ok(())
    }
}

#[derive(Accounts)]
#[instruction(match_id: u64)]
pub struct CreateMatch<'info> {
    #[account(
        init,
        payer = authority,
        space = 8 + Match::INIT_SPACE,
        seeds = [b"match", authority.key().as_ref(), &match_id.to_le_bytes()],
        bump
    )]
    pub game: Box<Account<'info, Match>>,
    #[account(mut)]
    pub authority: Signer<'info>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct JoinMatch<'info> {
    #[account(mut)]
    pub game: Box<Account<'info, Match>>,
    pub player: Signer<'info>,
}

#[derive(Accounts)]
pub struct StartMatch<'info> {
    #[account(mut)]
    pub game: Box<Account<'info, Match>>,
    pub authority: Signer<'info>,
}



#[derive(Accounts)]
pub struct PlayerAction<'info> {
    #[account(mut)]
    pub game: Box<Account<'info, Match>>,
    pub player: Signer<'info>,
}

#[derive(Accounts)]
pub struct ResolveRound<'info> {
    #[account(mut)]
    pub game: Box<Account<'info, Match>>,
    pub caller: Signer<'info>,
}

#[derive(Accounts)]
pub struct RecordMatchResult<'info> {
    #[account(mut)]
    pub game: Box<Account<'info, Match>>,
    #[account(
        init_if_needed,
        payer = player,
        space = 8 + PlayerProfile::INIT_SPACE,
        seeds = [b"profile", player.key().as_ref()],
        bump
    )]
    pub profile: Account<'info, PlayerProfile>,
    #[account(mut)]
    pub player: Signer<'info>,
    pub system_program: Program<'info, System>,
}

#[delegate]
#[derive(Accounts)]
#[instruction(match_id: u64)]
pub struct DelegateMatch<'info> {
    #[account(mut)] pub payer: Signer<'info>,
    /// CHECK: Match PDA
    #[account(mut, del, seeds = [b"match", payer.key().as_ref(), &match_id.to_le_bytes()], bump)]
    pub pda: UncheckedAccount<'info>,
}
#[vrf]
#[derive(Accounts)]
pub struct RequestVrfStart<'info> {
    #[account(mut)] pub payer: Signer<'info>,
    #[account(mut)] pub game: Box<Account<'info, Match>>,
    /// CHECK: VRF oracle queue
    #[account(mut)] pub oracle_queue: UncheckedAccount<'info>,
}
#[vrf_callback]
#[derive(Accounts)]
pub struct CallbackVrfStart<'info> { #[account(mut)] pub game: Box<Account<'info, Match>>, }
#[commit]
#[derive(Accounts)]
pub struct CommitMatch<'info> {
    #[account(mut)] pub payer: Signer<'info>,
    #[account(mut)] pub game: Box<Account<'info, Match>>,
}
#[error_code]
pub enum GameError {
    #[msg("Unauthorized operator")]
    Unauthorized,
    #[msg("Match is not in the lobby")]
    NotInLobby,
    #[msg("Match is not being played")]
    NotPlaying,
    #[msg("Match has not finished yet")]
    NotFinished,
    #[msg("Match result already recorded")]
    AlreadyRecorded,
    #[msg("Round count must be between 6 and 30")]
    InvalidRoundCount,
    #[msg("Sets to win must be between 1 and 5")]
    InvalidSetCount,
    #[msg("Lobby is full")]
    LobbyFull,
    #[msg("Player already joined")]
    AlreadyJoined,
    #[msg("Signer is not a player in this match")]
    NotAPlayer,
    #[msg("This seat is not part of the current round")]
    NotInRound,
    #[msg("Card already played this round")]
    AlreadyPlayed,
    #[msg("Hand index out of range")]
    BadHandIndex,
    #[msg("Waiting for players to play their cards")]
    WaitingForPlayers,
    #[msg("Swap not available")]
    SwapUnavailable,
    #[msg("Double Down chip not available")]
    DoubleUnavailable,
}
