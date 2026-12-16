# Ticker Clash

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
