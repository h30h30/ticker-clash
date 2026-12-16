# Ticker Clash

## Live Deployment & Verification

- **Live App:** [https://tickerclash.netlify.app](https://tickerclash.netlify.app)
- **Solana Devnet Program ID:** [`EDWtsHiQ48jTSTXymdbr7kE6RQXMAVBDg38tALnBnrXP`](https://explorer.solana.com/address/EDWtsHiQ48jTSTXymdbr7kE6RQXMAVBDg38tALnBnrXP?cluster=devnet)
- **Binary Target:** `sBPFv3` (`SIMD-0500` compliant, `cargo build-sbf --tools-version v1.57 --arch v3`)
- **MagicBlock ER Endpoint:** `https://devnet-eu.magicblock.app` (Validator: `MEUGGrYPxKk17hCr7wpT6s8dtNokZj5U2L57vjYMS8e`)
- **SDK Stack:** Anchor `1.0.2`, `ephemeral-rollups-sdk 0.18.2` (`anchor` + `vrf`)

### Verified End-to-End Lifecycle (Devnet L1 + MagicBlock ER & VRF)

Sample Match PDA: [`DnXCskXXNWqGi9cRfPzfkMvpG9BtHjewhWo1AikRtgMG`](https://explorer.solana.com/address/DnXCskXXNWqGi9cRfPzfkMvpG9BtHjewhWo1AikRtgMG?cluster=devnet)

| Step | Layer | Latency | Transaction |
| :--- | :--- | :--- | :--- |
| `create_match` | Solana Devnet L1 | 1145ms | [`MwHEEpn...udhDH79Z`](https://explorer.solana.com/tx/MwHEEpnU6BJc8L6eHNq8awbxGVrpESRp4WNQMYX3vj88R7Liw9X5UdGJB7hwTjqvxpxKexXdv4Qv9JuudhDH79Z?cluster=devnet) |
| `delegate_match` | L1 -> MagicBlock ER | 920ms | [`3GdFWoG...mdHY9tHE`](https://explorer.solana.com/tx/3GdFWoGuUSYUjppsE8H8YdaWCB19woCFmQAsJkeKAmSTTTV7AvQuYmvrR58mYx7DWz7Gbcfq7XjrAgApmdHY9tHE?cluster=devnet) |
| `request_vrf_start` | MagicBlock ER (VRF) | 1035ms | `4WKStdz4E8T5K2x5GusDJ3w119ZoWWSXTxBg6XzSiNRhLLcBKDtH3qEJkSFxzcnpeVmWvtv1hbHfRsQXUMoqE7Sy` |
| `callback_vrf_start` | MagicBlock VRF Oracle | 800ms | Match state transitioned to `Playing` on ER |
| `play_card` + `resolve_round` | MagicBlock ER | 668ms | `3qTJxWq2rDimNGwdJboihsPUfwG3K4TD3uygk28ZH6HcRoH4o3w7wZYXHQD8mCed5UFKUnWXCXdQRw9afLPgAd3k` |
| `commit_and_undelegate_match` | ER -> Solana Devnet L1 | 334ms | `4GerQJWLr2kMCNfbn81ZjGQUi9kSTep1AHu3dFXKTLu9kGtqzWGApQoiUT7j9vcrsYhvGjYpMjEXkrV5f2Thrjir` |


A 4-player on-chain tabletop card game on **Solana** where every card is a real crypto token powered by live **CoinGecko** market data. Each round, verifiable randomness selects the winning metric (`24h %`, `7d %`, `Volume`, or `Market Cap`), players commit a card face-down, and the highest stat sweeps the table.

Built for **Solana Blitz v11** (*Play the Market: Entertainment Finance*) with **MagicBlock Ephemeral Rollups + VRF** and **CoinGecko Analyst API**.

- **Network:** Solana Devnet + MagicBlock Ephemeral Rollup
- **Mode:** Quick Play (1 Human vs 3 Bots) + On-chain Devnet Lobby
- **Data:** CoinGecko Analyst (Pro) API with automatic Demo API & offline snapshot fallback

---

## Quick Start (Local Tabletop + Smart Contract)

### 1. Run the Board Game Frontend (Immediate Play)

```bash
cd app
cp .env.example .env.local
# Add your CoinGecko Analyst API key in .env.local
npm install
npm run dev
```

Open `http://localhost:3000`. You can immediately play a full tabletop match powered by live CoinGecko Analyst market data (or the bundled `data/snapshot.json` fallback), and connect Phantom/Backpack on Devnet for on-chain matches.

### 2. Build & Test the Solana Anchor Program

```bash
# From the repository root (ticker-clash/)
cargo test
anchor build
solana config set --url devnet
solana airdrop 2
anchor keys sync
anchor deploy --provider.cluster devnet
```

Copy the deployed Program ID into `app/.env.local` as `NEXT_PUBLIC_PROGRAM_ID`.

---

## CoinGecko Analyst API Setup

This project supports both the **CoinGecko Analyst (Pro) API** and the free **Demo API**:

```env
# For Analyst / Pro key (valid through hackathon):
COINGECKO_API_KEY=your_analyst_key_here
COINGECKO_API_TIER=pro

# Or switch to free Demo key later:
# COINGECKO_API_TIER=demo
```

The `/api/deck` route fetches `/search/trending` + `/coins/markets` (with `sparkline=true` and `price_change_percentage=24h,7d`), caches the 24-card deck for 3 minutes, excludes USD-pegged stablecoins for sharper gameplay, and automatically falls back to `app/data/snapshot.json` if the API is unavailable.

---

## Game Rules

| Rule | Detail |
|---|---|
| **Players** | 4 seats (1 Human + 3 Bots in Quick Play, or PvP lobby) |
| **Deck** | 24 unique token cards (CoinGecko Trending + Top Market Cap) |
| **Starting Hand** | 6 cards each |
| **Active Stat** | Rolled each round via VRF: `24H %`, `7D %`, `VOLUME`, `MKT CAP` |
| **Clash** | All active contenders commit 1 card, then reveal simultaneously |
| **War (Tie)** | Tied contenders lock all table cards into the War Pot and play 1 more card on the same stat; a second tie is broken by VRF |
| **Stat Swap** | 1 brass Swap token per player per match; re-rolls the active stat before any card is played (disabled during War) |
| **Victory** | Hold all 24 cards, or hold the most cards after Round 30 (tiebreak: highest total `24h %` in hand) |

---

## MagicBlock Integration

See `MAGICBLOCK_GUIDE.md` for the step-by-step Devnet integration of:
1. **Ephemeral Rollups (`ephemeral-rollups-sdk`)**: Delegating the `Match` PDA for instant, zero-fee rounds (`play_card`, `use_swap`, `resolve_round`) and committing final state back to Solana L1.
2. **MagicBlock VRF (`ephemeral-vrf-sdk`)**: Replacing client-supplied seeds with verifiable on-chain randomness for deck shuffle, per-round stat rolls, and War tie-breaks.
