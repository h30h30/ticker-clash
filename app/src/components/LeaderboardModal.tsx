"use client";

import React from "react";
import { X, Trophy, Award } from "lucide-react";
import { LeaderboardEntry } from "@/lib/types";

interface LeaderboardModalProps {
  entries: LeaderboardEntry[];
  onClose: () => void;
}

const BADGE_STYLE: Record<LeaderboardEntry["badgeTier"], string> = {
  Gold: "bg-amber-400/20 text-amber-300 border-amber-400/60",
  Silver: "bg-slate-300/20 text-slate-200 border-slate-300/50",
  Bronze: "bg-orange-500/20 text-orange-300 border-orange-400/50",
  Challenger: "bg-stone-800 text-stone-400 border-stone-700",
};

export function LeaderboardModal({ entries, onClose }: LeaderboardModalProps) {
  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-xl rounded-2xl border border-brass-500/50 walnut-rail p-6 text-stone-200 relative">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 rounded-lg bg-stone-900/70 border border-stone-700 hover:border-brass-400 text-stone-300"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="flex items-center gap-2.5">
          <Trophy className="w-5 h-5 text-brass-300" />
          <div className="font-display text-xl font-bold tracking-wider text-brass-200">
            DEVNET LEADERBOARD
          </div>
        </div>
        <p className="text-xs text-stone-400 mt-1">
          On-chain PlayerProfile rankings · Wins upgrade your Devnet ownership badge.
        </p>

        <div className="mt-4 overflow-hidden rounded-xl border border-brass-600/30 bg-felt-950/80">
          <table className="w-full text-left text-xs">
            <thead className="bg-black/40 text-brass-300 font-mono uppercase text-[10px] tracking-wider">
              <tr>
                <th className="py-2.5 px-3">#</th>
                <th className="py-2.5 px-3">Player</th>
                <th className="py-2.5 px-3 text-right">Wins</th>
                <th className="py-2.5 px-3 text-right">Best Vault</th>
                <th className="py-2.5 px-3 text-right">Badge</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-800/70">
              {entries.map((row, idx) => (
                <tr
                  key={row.wallet}
                  className={row.isYou ? "bg-brass-500/15" : "hover:bg-white/[0.02]"}
                >
                  <td className="py-2.5 px-3 font-mono text-stone-400">{idx + 1}</td>
                  <td className="py-2.5 px-3">
                    <div className="font-semibold text-stone-100">
                      {row.label}
                      {row.isYou && (
                        <span className="ml-1.5 text-[9px] px-1.5 py-0.5 rounded bg-brass-400/20 text-brass-300 font-mono">
                          YOU
                        </span>
                      )}
                    </div>
                    <div className="text-[10px] font-mono text-stone-500">{row.wallet}</div>
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono font-bold text-brass-200">
                    {row.wins}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono text-stone-300">
                    {row.bestVault} cards
                  </td>
                  <td className="py-2.5 px-3 text-right">
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10px] font-semibold ${
                        BADGE_STYLE[row.badgeTier]
                      }`}
                    >
                      <Award className="w-3 h-3" />
                      {row.badgeTier}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
