"use client";

import React from "react";
import { X, Swords, Repeat2, Trophy, Sparkles, SlidersHorizontal, Coins } from "lucide-react";

export function RulesModal({ onClose }: { onClose: () => void }) {
  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl border border-brass-500/50 walnut-rail p-6 text-stone-200 relative max-h-[90vh] overflow-y-auto table-scroll"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 rounded-lg bg-stone-900/70 border border-stone-700 hover:border-brass-400 text-stone-300"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="font-display text-xl font-bold tracking-wider text-brass-200">
          TICKER CLASH · RULEBOOK
        </div>
        <p className="text-xs text-stone-400 mt-1">
          Tactical on-chain tabletop market battles built for Solana Blitz v11.
        </p>

        <div className="mt-5 space-y-3 text-sm">
          <div className="flex gap-3 p-3 rounded-xl bg-felt-950/75 border border-brass-600/30">
            <Sparkles className="w-5 h-5 text-brass-300 flex-shrink-0 mt-0.5" />
            <div>
              <div className="font-semibold text-brass-200">Single-Use Cards &amp; Themed Market Decks</div>
              <p className="text-xs text-stone-300 mt-0.5">
                Pick <strong>Full Market</strong>, <strong>Solana Ecosystem</strong>, or <strong>Meme Arena</strong>. Every deal gives 6 single-use cards; captured cards move into your <strong>Vault</strong> instead of returning to your hand. Click the small info icon on any card to inspect its CoinGecko dossier.
              </p>
            </div>
          </div>

          <div className="flex gap-3 p-3 rounded-xl bg-felt-950/75 border border-brass-600/30">
            <Coins className="w-5 h-5 text-rose-400 flex-shrink-0 mt-0.5" />
            <div>
              <div className="font-semibold text-brass-200">2x Double Down Raise Chip</div>
              <p className="text-xs text-stone-300 mt-0.5">
                Each player holds one <strong>2x Raise Chip</strong> per match (refreshes every Set). Activate it before playing a card: win the round for <strong>double Vault points</strong>, or lose the round and pay a <strong>-1 Vault penalty</strong>.
              </p>
            </div>
          </div>

          <div className="flex gap-3 p-3 rounded-xl bg-felt-950/75 border border-brass-600/30">
            <SlidersHorizontal className="w-5 h-5 text-sky-400 flex-shrink-0 mt-0.5" />
            <div>
              <div className="font-semibold text-brass-200">Rounds Mode vs Set Mode</div>
              <p className="text-xs text-stone-300 mt-0.5">
                <strong>Rounds Mode:</strong> Play 6 to 30 rounds with auto-redeals; highest total Vault wins.<br />
                <strong>Set Mode:</strong> Each 6-card deal is 1 Set. First to 2 (Bo3) or 3 (Bo5) Sets wins—Swaps &amp; 2x Chips refresh every Set.
              </p>
            </div>
          </div>

          <div className="flex gap-3 p-3 rounded-xl bg-felt-950/75 border border-brass-600/30">
            <Swords className="w-5 h-5 text-emerald-400 flex-shrink-0 mt-0.5" />
            <div>
              <div className="font-semibold text-brass-200">Distinct Bot Personalities &amp; Stat Modes</div>
              <p className="text-xs text-stone-300 mt-0.5">
                <strong>Whale Bot</strong> holds aces for big pots, <strong>Degen Bot</strong> risks 2x Double Downs, and <strong>Quant Bot</strong> spends its Brass Swap when weak. Play with <strong>Vol/MCap Balanced</strong>, <strong>Classic Market</strong>, or <strong>5-Stat Blitz</strong>.
              </p>
            </div>
          </div>

          <div className="flex gap-3 p-3 rounded-xl bg-felt-950/75 border border-brass-600/30">
            <Trophy className="w-5 h-5 text-brass-300 flex-shrink-0 mt-0.5" />
            <div>
              <div className="font-semibold text-brass-200">MVP Trophy Vault &amp; Real Ownership</div>
              <p className="text-xs text-stone-300 mt-0.5">
                Winning a match stamps your MVP Token Card into your permanent <strong>Trophy Vault</strong> and upgrades your Devnet Leaderboard Badge (Bronze → Silver → Gold).
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
