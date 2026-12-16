"use client";

import React from "react";
import { Crown, Flame, Swords, Trophy, Vault, X, BarChart3 } from "lucide-react";
import { GameState } from "@/lib/types";
import { SEATS, STAT_MODE_LABELS } from "@/lib/engine";

interface ScorecardTableProps {
  game: GameState;
  compact?: boolean;
  highlightSetStats?: boolean;
}

function getSortedSeatOrder(game: GameState, bySet: boolean): number[] {
  const isSetMode = game.config.gameMode === "sets";
  return [0, 1, 2, 3].sort((a, b) => {
    if (isSetMode && !bySet) {
      if (game.setWins[b] !== game.setWins[a]) return game.setWins[b] - game.setWins[a];
    }
    const va = bySet ? game.setVault[a] : game.totalVault[a];
    const vb = bySet ? game.setVault[b] : game.totalVault[b];
    if (vb !== va) return vb - va;
    const sa = bySet ? game.set24hSum[a] : game.total24hSum[a];
    const sb = bySet ? game.set24hSum[b] : game.total24hSum[b];
    return sb - sa;
  });
}

/**
 * Full Mode-Aware Player Scorecard Table
 * Used at End-of-Set, End-of-Deal, Match Finish, and the live Stats Modal.
 */
export function ScorecardTable({
  game,
  compact = false,
  highlightSetStats = false,
}: ScorecardTableProps) {
  const isSetMode = game.config.gameMode === "sets";
  const order = getSortedSeatOrder(game, isSetMode && highlightSetStats);

  return (
    <div className="w-full overflow-x-auto table-scroll rounded-xl border border-brass-500/35 bg-felt-950/90 shadow-inner">
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-black/45 border-b border-brass-600/25 text-[10px] font-mono">
        <div className="flex items-center gap-2 text-brass-300 uppercase tracking-wider">
          <BarChart3 className="w-3.5 h-3.5" />
          <span>
            {isSetMode
              ? `SET MODE · FIRST TO ${game.config.setsToWin} SETS (SET ${game.currentSet})`
              : `ROUNDS MODE · ROUND ${game.round} / ${game.config.targetRounds}`}
          </span>
        </div>
        <span className="px-2 py-0.5 rounded bg-brass-500/15 border border-brass-500/35 text-brass-200">
          {STAT_MODE_LABELS[game.config.statMode]}
        </span>
      </div>

      <table className={`w-full text-left ${compact ? "text-[11px]" : "text-xs"}`}>
        <thead className="bg-black/30 text-brass-400/90 font-mono uppercase text-[9.5px] tracking-wider">
          <tr>
            <th className="py-2 px-2.5">#</th>
            <th className="py-2 px-2.5">Player</th>
            {isSetMode && <th className="py-2 px-2 text-center">Sets</th>}
            <th className="py-2 px-2 text-right">Hands Won</th>
            <th className="py-2 px-2 text-right">
              {isSetMode ? "Set / Total Vault" : "Vault Cards"}
            </th>
            <th className="py-2 px-2 text-right">Held</th>
            <th className="py-2 px-2 text-right">Wars</th>
            <th className="py-2 px-2 text-right" title="Tiebreaker: cumulative 24h % of captured cards">
              Net 24h %
            </th>
            <th className="py-2 px-2.5 text-right">Best Play</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-stone-800/70 font-mono">
          {order.map((seat, rank) => {
            const info = SEATS[seat];
            const st = game.seatStats[seat];
            const isHuman = seat === 0;
            const isLeader = rank === 0;
            const net24 = isSetMode && highlightSetStats ? st.setNet24hPct : st.net24hPct;

            return (
              <tr
                key={seat}
                className={
                  isHuman
                    ? "bg-brass-500/15"
                    : isLeader
                    ? "bg-emerald-500/10"
                    : "hover:bg-white/[0.02]"
                }
              >
                <td className="py-2 px-2.5 text-stone-400">
                  {rank === 0 ? (
                    <Crown className="w-3.5 h-3.5 text-brass-300" />
                  ) : (
                    rank + 1
                  )}
                </td>
                <td className="py-2 px-2.5">
                  <div className="flex items-center gap-1.5">
                    <span
                      className="w-2 h-2 rounded-full flex-shrink-0"
                      style={{ backgroundColor: info.avatarColor }}
                    />
                    <span
                      className={`font-display font-bold tracking-wider ${
                        isHuman ? "text-brass-200" : "text-stone-100"
                      }`}
                    >
                      {info.name}
                    </span>
                    {st.winStreak >= 2 && (
                      <span
                        title={`${st.winStreak} round win streak`}
                        className="inline-flex items-center text-[9px] text-amber-300"
                      >
                        <Flame className="w-3 h-3" />
                        {st.winStreak}
                      </span>
                    )}
                  </div>
                </td>
                {isSetMode && (
                  <td className="py-2 px-2 text-center">
                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-black/50 border border-brass-500/35 text-amber-300 font-bold">
                      <Trophy className="w-2.5 h-2.5" />
                      {game.setWins[seat]}/{game.config.setsToWin}
                    </span>
                  </td>
                )}
                <td className="py-2 px-2 text-right text-stone-200 font-semibold">
                  {isSetMode && highlightSetStats
                    ? `${st.setRoundsWon} (${st.roundsWon})`
                    : st.roundsWon}
                </td>
                <td className="py-2 px-2 text-right font-bold text-brass-200">
                  {isSetMode
                    ? `${game.setVault[seat]} / ${game.totalVault[seat]}`
                    : game.totalVault[seat]}
                </td>
                <td className="py-2 px-2 text-right text-stone-400">
                  {game.hands[seat].length}
                </td>
                <td className="py-2 px-2 text-right text-stone-300">
                  {st.warsWon > 0 ? (
                    <span className="inline-flex items-center gap-0.5 text-amber-300">
                      <Swords className="w-2.5 h-2.5" />
                      {st.warsWon}
                    </span>
                  ) : (
                    "0"
                  )}
                </td>
                <td
                  className={`py-2 px-2 text-right font-semibold ${
                    net24 >= 0 ? "text-emerald-400" : "text-rose-400"
                  }`}
                >
                  {net24 >= 0 ? "+" : ""}
                  {net24.toFixed(1)}%
                </td>
                <td className="py-2 px-2.5 text-right text-[10px]">
                  {st.bestCardSymbol ? (
                    <span className="text-stone-200">
                      <strong className="text-brass-300">{st.bestCardSymbol}</strong>{" "}
                      <span className="text-stone-400">({st.bestCardValue})</span>
                    </span>
                  ) : (
                    <span className="text-stone-600">—</span>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/**
 * Compact Live Round Standings Strip displayed right inside the board after every round
 */
export function LiveRoundStatsBar({
  game,
  onOpenFullStats,
}: {
  game: GameState;
  onOpenFullStats: () => void;
}) {
  const isSetMode = game.config.gameMode === "sets";
  const order = getSortedSeatOrder(game, false);

  return (
    <div className="rounded-xl border border-brass-600/30 bg-black/45 px-3 py-2 flex flex-wrap items-center justify-between gap-2">
      <div className="flex items-center gap-2 flex-wrap flex-1">
        <span className="text-[9px] font-mono uppercase tracking-widest text-brass-400/90 mr-1">
          LIVE STANDINGS:
        </span>
        {order.map((seat, idx) => {
          const info = SEATS[seat];
          const st = game.seatStats[seat];
          const justWon = game.lastRoundWinner === seat;
          return (
            <div
              key={seat}
              className={`inline-flex items-center gap-2 px-2.5 py-1 rounded-lg border text-[10px] font-mono transition ${
                justWon
                  ? "bg-brass-500/20 border-brass-300 text-brass-100"
                  : seat === 0
                  ? "bg-walnut-900/80 border-brass-600/45 text-stone-200"
                  : "bg-stone-950/75 border-stone-800 text-stone-300"
              }`}
            >
              <span className="text-stone-500">#{idx + 1}</span>
              <span
                className="w-1.5 h-1.5 rounded-full"
                style={{ backgroundColor: info.avatarColor }}
              />
              <strong className={seat === 0 ? "text-brass-200" : "text-stone-100"}>
                {info.name}
              </strong>
              <span className="text-stone-400" title="Hands Won">
                W:{st.roundsWon}
              </span>
              <span className="inline-flex items-center gap-0.5 text-brass-300" title="Vault Cards">
                <Vault className="w-2.5 h-2.5" />
                {isSetMode ? `${game.setVault[seat]}/${game.totalVault[seat]}` : game.totalVault[seat]}
              </span>
              <span className="text-stone-400" title="Cards Held in Hand">
                H:{game.hands[seat].length}
              </span>
              {isSetMode && (
                <span className="text-amber-300 font-bold" title="Sets Won">
                  S:{game.setWins[seat]}
                </span>
              )}
            </div>
          );
        })}
      </div>

      <button
        onClick={onOpenFullStats}
        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-walnut-950/90 border border-brass-600/40 hover:border-brass-300 text-[10px] font-mono text-brass-200 transition"
      >
        <BarChart3 className="w-3 h-3" />
        Full Stats
      </button>
    </div>
  );
}

/**
 * Full Match Stats Modal (accessible anytime via top bar or Full Stats button)
 */
export function MatchStatsModal({
  game,
  onClose,
}: {
  game: GameState;
  onClose: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-3xl rounded-2xl border border-brass-500/50 walnut-rail p-5 sm:p-6 text-stone-200 relative">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 rounded-lg bg-stone-900/70 border border-stone-700 hover:border-brass-400 text-stone-300"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="flex items-center gap-2.5 mb-1">
          <BarChart3 className="w-5 h-5 text-brass-300" />
          <div className="font-display text-xl font-bold tracking-wider text-brass-200">
            MATCH SCORECARD &amp; PLAYER STATS
          </div>
        </div>
        <p className="text-xs text-stone-400 mb-4">
          Live breakdown of hands won, captured vault cards, remaining hand size, War victories, and 24h % tiebreaker strength.
        </p>

        <ScorecardTable game={game} />
      </div>
    </div>
  );
}
