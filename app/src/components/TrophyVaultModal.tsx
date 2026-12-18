"use client";

import React from "react";
import { X, Award, Sparkles, Crown } from "lucide-react";
import { TokenCardData, TrophyCard } from "@/lib/types";
import { DECK_THEME_LABELS, STAT_MODE_LABELS } from "@/lib/engine";
import { TokenCard } from "./TokenCard";

interface TrophyVaultModalProps {
  trophies: TrophyCard[];
  onInspectCard: (card: TokenCardData) => void;
  onClose: () => void;
}

const TIER_PILL: Record<TrophyCard["badgeTier"], string> = {
  Gold: "bg-amber-400/20 text-amber-200 border-amber-300/70",
  Silver: "bg-slate-300/20 text-slate-100 border-slate-300/60",
  Bronze: "bg-orange-500/20 text-orange-200 border-orange-400/60",
};

export function TrophyVaultModal({
  trophies,
  onInspectCard,
  onClose,
}: TrophyVaultModalProps) {
  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl max-h-[88vh] overflow-y-auto table-scroll rounded-2xl border border-brass-500/55 walnut-rail p-5 sm:p-6 text-stone-200 relative"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 rounded-lg bg-stone-900/75 border border-stone-700 hover:border-brass-400 text-stone-300"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="flex items-center gap-2.5">
          <Award className="w-6 h-6 text-brass-300" />
          <div className="font-display text-xl font-extrabold tracking-wider text-brass-200">
            MY TROPHY VAULT ({trophies.length})
          </div>
        </div>
        <p className="text-xs text-stone-400 mt-1">
          Every match victory stamps your MVP Token Card with its live CoinGecko market snapshot into your permanent collection.
        </p>

        {trophies.length === 0 ? (
          <div className="mt-6 rounded-2xl border border-dashed border-brass-600/40 bg-felt-950/65 py-12 px-4 text-center">
            <Crown className="w-10 h-10 text-brass-500/60 mx-auto mb-3" />
            <div className="font-display text-base font-bold text-brass-200">
              Your Trophy Shelf is Empty
            </div>
            <p className="text-xs text-stone-400 mt-1 max-w-sm mx-auto">
              Win a match in Rounds Mode or Set Mode to mint your first MVP Token Trophy Card and unlock Devnet badges!
            </p>
          </div>
        ) : (
          <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {trophies.map((t) => (
              <div
                key={t.trophyId}
                className="rounded-2xl border border-brass-500/35 bg-felt-950/80 p-3.5 flex flex-col items-center gap-3 shadow-lg"
              >
                <div className="w-full flex items-center justify-between text-[10px] font-mono">
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border font-bold ${
                      TIER_PILL[t.badgeTier]
                    }`}
                  >
                    <Sparkles className="w-2.5 h-2.5" />
                    {t.badgeTier} Trophy
                  </span>
                  <span className="text-stone-400">
                    {new Date(t.earnedAt).toLocaleDateString()}
                  </span>
                </div>

                <TokenCard
                  card={t.card}
                  activeStat={t.statMode === "balanced_volmcap" ? "volMcapPct" : "change24h"}
                  statMode={t.statMode}
                  isWinner
                  compact
                  onInspect={() => onInspectCard(t.card)}
                />

                <div className="w-full rounded-lg bg-black/45 border border-stone-800/80 p-2 text-[10px] font-mono space-y-0.5">
                  <div className="flex justify-between">
                    <span className="text-stone-400">MVP Play:</span>
                    <span className="text-brass-200 font-bold">
                      {t.winningStatLabel} ({t.winningStatValue})
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-stone-400">Vault Score:</span>
                    <span className="text-emerald-400 font-bold">{t.vaultScore} pts</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-stone-400">Arena:</span>
                    <span className="text-stone-300">
                      {(DECK_THEME_LABELS[t.deckTheme] ?? "Full Market")} · {STAT_MODE_LABELS[t.statMode]}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
