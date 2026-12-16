# MagicBlock Ephemeral Rollups & VRF Integration Guide

The base Anchor program in `programs/ticker_clash` is already architected as a **single-account game state (`Match`)**, which is the exact pattern required for MagicBlock Ephemeral Rollups (ER).

## Step 1: Add MagicBlock Crates (`programs/ticker_clash/Cargo.toml`)

Uncomment the MagicBlock dependencies once your base Anchor build passes on Devnet:

```toml
ephemeral-rollups-sdk = { version = "0.2.9", features = ["anchor"] }
ephemeral-vrf-sdk = { version = "0.1.2", features = ["anchor"] }
```

*(Check `docs.magicblock.gg` for the latest crate versions matching your local Anchor CLI.)*

## Step 2: Enable Ephemeral Rollups in `lib.rs`

1. Add `#[ephemeral]` above `#[program]`:
```rust
use ephemeral_rollups_sdk::anchor::{commit, delegate, ephemeral};
use ephemeral_rollups_sdk::cpi::DelegateConfig;
use ephemeral_rollups_sdk::ephem::commit_and_undelegate_accounts;

#[ephemeral]
#[program]
pub mod ticker_clash { ... }
```

2. Add the two delegation instructions:
```rust
pub fn delegate_match(ctx: Context<DelegateMatch>, match_id: u64) -> Result<()> {
    ctx.accounts.delegate_pda(
        &ctx.accounts.authority,
        &[b"match", ctx.accounts.authority.key().as_ref(), &match_id.to_le_bytes()],
        DelegateConfig::default(),
    )?;
    Ok(())
}

pub fn commit_and_undelegate_match(ctx: Context<CommitMatch>) -> Result<()> {
    commit_and_undelegate_accounts(
        &ctx.accounts.authority,
        vec![&ctx.accounts.game.to_account_info()],
        &ctx.accounts.magic_context,
        &ctx.accounts.magic_program,
    )?;
    Ok(())
}
```

3. Use `#[delegate]` on `DelegateMatch` and `#[commit]` on `CommitMatch`.

## Step 3: Replace `start_match(seed)` with MagicBlock VRF

1. Add `request_deal` which invokes `ephemeral_vrf_sdk::instructions::create_request_randomness_ix` with a callback pointing to `callback_deal`.
2. In `callback_deal(ctx: Context<CallbackDeal>, randomness: [u8; 32])`, verify the VRF program identity (`ephemeral_vrf_sdk::consts::VRF_PROGRAM_IDENTITY`) and call `ctx.accounts.game.start(randomness)`.
3. Optionally do the same for `request_round_stat` if you want fresh VRF entropy per round instead of deriving from the VRF-seeded hash chain.

## Step 4: Frontend Dual-Connection Setup (`app/src/lib/solana.ts`)

- Send `create_match`, `delegate_match`, and `record_match_result` to **Solana Devnet RPC** (`https://api.devnet.solana.com`).
- Send `play_card`, `use_swap`, `resolve_round`, and `commit_and_undelegate_match` to **MagicBlock Devnet ER RPC** (`https://devnet.magicblock.app`).
- For zero-popup real-time gameplay, generate a browser ephemeral `Keypair` session signer (or MagicBlock session key) so moves execute in <50ms with zero wallet popups.
