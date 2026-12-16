"use client";

import React, { useState } from "react";
import { Flame, Crown, Swords, Sparkles, Info } from "lucide-react";
import { StatKey, StatMode, TokenCardData } from "@/lib/types";
import { formatStatValue, getStatPool } from "@/lib/engine";

interface TokenCardProps {
  card: TokenCardData;
  activeStat: StatKey;
  statMode: StatMode;
  faceDown?: boolean;
  selectable?: boolean;
  selected?: boolean;
  isWinner?: boolean;
  isTiedWar?: boolean;
  isDimmed?: boolean;
  winBadgeText?: string;
  compact?: boolean;
  onClick?: () => void;
  onHover?: () => void;
  onInspect?: () => void;
}

function Sparkline({ points, positive }: { points: number[]; positive: boolean }) {
  if (!points || points.length < 2) return null;
  const min = Math.min(...points);
  const max = Math.max(...points);
  const range = max - min || 1;
  const w = 136;
  const h = 30;

  const coords = points.map((p, i) => {
    const x = (i / (points.length - 1)) * w;
    const y = h - 3 - ((p - min) / range) * (h - 6);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });

  const linePath = `M ${coords.join(" L ")}`;
  const areaPath = `${linePath} L ${w},${h} L 0,${h} Z`;
  const stroke = positive ? "#34d399" : "#f87171";
  const fillId = positive ? "sparkGradUp" : "sparkGradDown";

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-7 overflow-visible">
      <defs>
        <linearGradient id={fillId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={stroke} stopOpacity="0.32" />
          <stop offset="100%" stopColor={stroke} stopOpacity="0.0" />
        </linearGradient>
      </defs>
      <line x1="0" y1={h / 2} x2={w} y2={h / 2} stroke="rgba(217,179,85,0.14)" strokeDasharray="2 3" />
      <path d={areaPath} fill={`url(#${fillId})`} />
      <path d={linePath} fill="none" stroke={stroke} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function TokenCard({
  card,
  activeStat,
  statMode,
  faceDown = false,
  selectable = false,
  selected = false,
  isWinner = false,
  isTiedWar = false,
  isDimmed = false,
  winBadgeText,
  compact = false,
  onClick,
  onHover,
  onInspect,
}: TokenCardProps) {
  const [imgError, setImgError] = useState(false);

  const isBlueChip = card.marketCapUsd >= 50_000_000_000;
  const rarityBorder = isWinner
    ? "from-yellow-100 via-brass-300 to-amber-500"
    : isTiedWar
    ? "from-red-400 via-amber-400 to-red-600"
    : card.isTrending
    ? "from-brass-300 via-amber-500 to-brass-700"
    : isBlueChip
    ? "from-slate-200 via-sky-300 to-slate-500"
    : "from-emerald-400/80 via-brass-500/80 to-emerald-900";

  const isFiveStat = statMode === "all_five";
  const sizeClass = compact
    ? isFiveStat
      ? "w-[144px] h-[222px]"
      : "w-[138px] h-[202px]"
    : isFiveStat
    ? "w-[168px] sm:w-[178px] h-[258px] sm:h-[270px]"
    : "w-[162px] sm:w-[174px] h-[238px] sm:h-[254px]";

  const pool = getStatPool(statMode);

  return (
    <div
      onClick={selectable ? onClick : undefined}
      onMouseEnter={selectable ? onHover : undefined}
      className={`relative perspective-1000 select-none transition-all duration-300 ${sizeClass} ${
        selectable
          ? "cursor-pointer hover:-translate-y-4 hover:z-30"
          : ""
      } ${selected ? "-translate-y-5 z-30" : ""} ${
        isWinner ? "-translate-y-2.5 scale-[1.07] z-30" : ""
      } ${isTiedWar ? "-translate-y-1.5 scale-[1.03] z-20 war-card-shake" : ""} ${
        isDimmed ? "opacity-45 scale-[0.94] saturate-50" : ""
      }`}
    >
      {/* Floating Celebratory Ribbon for Winner / WAR Tie */}
      {isWinner && winBadgeText && !faceDown && (
        <div className="pointer-events-none absolute -top-3.5 left-1/2 z-40 whitespace-nowrap animate-badge-pop">
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full brass-plate text-walnut-950 font-mono text-[9.5px] font-extrabold uppercase tracking-wider shadow-brass-glow border border-yellow-100/80">
            <Sparkles className="w-2.5 h-2.5" />
            {winBadgeText}
          </span>
        </div>
      )}

      {isTiedWar && !faceDown && (
        <div className="pointer-events-none absolute -top-3.5 left-1/2 z-40 whitespace-nowrap animate-badge-pop">
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-gradient-to-r from-red-600 to-amber-600 text-white font-mono text-[9.5px] font-extrabold uppercase tracking-wider shadow-lg border border-amber-200/70">
            <Swords className="w-2.5 h-2.5" />
            WAR TIE!
          </span>
        </div>
      )}

      <div
        className={`relative w-full h-full transition-transform duration-500 transform-style-3d ${
          faceDown ? "rotate-y-180" : ""
        }`}
      >
        {/* ================= FRONT FACE ================= */}
        <div
          className={`absolute inset-0 backface-hidden rounded-[14px] p-[2.5px] bg-gradient-to-br ${rarityBorder} foil-sheen overflow-hidden ${
            isWinner
              ? "winner-card-aura ring-2 ring-yellow-200"
              : isTiedWar
              ? "war-active-ring ring-2 ring-red-400"
              : selectable
              ? "shadow-card-rest hover:shadow-card-lift"
              : "shadow-card-rest"
          }`}
        >
          <div className="relative flex flex-col justify-between w-full h-full rounded-[11.5px] bg-gradient-to-b from-[#17211d] via-[#0e1513] to-[#080d0b] p-2.5 overflow-hidden">
            {/* Soft golden inner glow on winning card */}
            {isWinner && (
              <div className="pointer-events-none absolute inset-0 bg-radial from-amber-300/15 via-transparent to-transparent" />
            )}

            <span className="pointer-events-none absolute top-1 left-1 w-2 h-2 border-t border-l border-brass-400/50 rounded-tl-sm" />
            <span className="pointer-events-none absolute top-1 right-1 w-2 h-2 border-t border-r border-brass-400/50 rounded-tr-sm" />
            <span className="pointer-events-none absolute bottom-1 left-1 w-2 h-2 border-b border-l border-brass-400/50 rounded-bl-sm" />
            <span className="pointer-events-none absolute bottom-1 right-1 w-2 h-2 border-b border-r border-brass-400/50 rounded-br-sm" />

            {/* Header */}
            <div className="flex items-center justify-between gap-1.5 relative z-10">
              <div className="flex items-center gap-1.5 min-w-0">
                <div
                  className="relative flex-shrink-0 w-7 h-7 rounded-full border border-brass-400/70 bg-stone-950 flex items-center justify-center overflow-hidden shadow-inner"
                  style={{ boxShadow: `0 0 10px ${card.accent}44` }}
                >
                  {card.image && !imgError ? (
                    <img
                      src={card.image}
                      alt={card.symbol}
                      onError={() => setImgError(true)}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span className="text-[10px] font-bold font-mono" style={{ color: card.accent }}>
                      {card.symbol.slice(0, 3)}
                    </span>
                  )}
                </div>
                <div className="min-w-0">
                  <div className="font-display font-bold text-[13px] tracking-wider text-brass-200 leading-none truncate">
                    {card.symbol}
                  </div>
                  <div className="text-[9px] text-stone-400 truncate mt-0.5">{card.name}</div>
                </div>
              </div>

              {isWinner ? (
                <span className="flex-shrink-0 w-5 h-5 rounded-full brass-plate text-walnut-950 flex items-center justify-center shadow animate-bounce">
                  <Crown className="w-3 h-3" />
                </span>
              ) : card.isTrending ? (
                <span
                  title="CoinGecko Trending"
                  className="flex-shrink-0 px-1.5 py-0.5 rounded-full bg-amber-500/20 border border-amber-400/50 text-amber-300 flex items-center gap-0.5 text-[8px] font-bold uppercase tracking-wider"
                >
                  <Flame className="w-2.5 h-2.5" />
                  HOT
                </span>
              ) : null}
            </div>

            {/* 7D Sparkline */}
            <div className="my-1 px-1.5 py-1 rounded-md bg-black/45 border border-brass-600/25 shadow-inner relative z-10">
              <div className="flex items-center justify-between text-[8px] font-mono text-stone-500 mb-0.5">
                <span>7D CHART</span>
                <div className="flex items-center gap-1">
                  <span className={card.change7d >= 0 ? "text-emerald-400" : "text-rose-400"}>
                    {card.change7d >= 0 ? "▲" : "▼"}
                  </span>
                  {onInspect && !faceDown && (
                    <button
                      type="button"
                      title="Inspect live CoinGecko market dossier"
                      onClick={(e) => {
                        e.stopPropagation();
                        onInspect();
                      }}
                      className="p-0.5 rounded hover:bg-brass-500/25 text-stone-400 hover:text-brass-200 transition"
                    >
                      <Info className="w-2.5 h-2.5" />
                    </button>
                  )}
                </div>
              </div>
              <Sparkline points={card.sparkline} positive={card.change7d >= 0} />
            </div>

            {/* Dynamic Engraved Stat Plaques */}
            <div className="grid grid-cols-2 gap-1 relative z-10">
              {pool.map((s, idx) => {
                const isActive = s.key === activeStat;
                const val = formatStatValue(card, s.key);
                const isPct = s.key === "change24h" || s.key === "change7d";
                const positive =
                  s.key === "change24h"
                    ? card.change24h >= 0
                    : s.key === "change7d"
                    ? card.change7d >= 0
                    : undefined;
                const fullWidth = isFiveStat && idx === 4;

                return (
                  <div
                    key={s.key}
                    className={`rounded-md px-1.5 py-1 border transition-all ${
                      fullWidth ? "col-span-2 flex items-center justify-between" : ""
                    } ${
                      isActive && isWinner
                        ? "bg-gradient-to-b from-yellow-300/45 to-amber-600/45 border-yellow-200 shadow-[0_0_16px_rgba(250,210,100,0.75)]"
                        : isActive
                        ? "bg-gradient-to-b from-brass-400/35 to-brass-700/35 border-brass-300 shadow-[0_0_12px_rgba(217,179,85,0.45)]"
                        : "bg-stone-950/75 border-stone-800/90"
                    }`}
                  >
                    <div
                      className={`text-[8px] font-mono tracking-wider uppercase leading-none ${
                        isActive ? "text-brass-200 font-bold" : "text-stone-500"
                      }`}
                    >
                      {s.shortLabel}
                    </div>
                    <div
                      className={`font-mono font-bold ${fullWidth ? "" : "mt-0.5"} leading-tight truncate ${
                        compact ? "text-[10px]" : "text-[11px]"
                      } ${
                        isActive
                          ? "text-white"
                          : isPct && positive === true
                          ? "text-emerald-400"
                          : isPct && positive === false
                          ? "text-rose-400"
                          : s.key === "volMcapPct"
                          ? "text-amber-300"
                          : "text-stone-200"
                      }`}
                    >
                      {val}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* ================= BACK FACE ================= */}
        <div className="absolute inset-0 backface-hidden rotate-y-180 rounded-[14px] p-[2.5px] bg-gradient-to-br from-brass-300 via-brass-600 to-walnut-900 shadow-card-rest">
          <div className="w-full h-full rounded-[11.5px] card-back-pattern border border-brass-400/35 flex flex-col items-center justify-center p-3">
            <div className="w-full h-full rounded-lg border border-brass-500/30 flex flex-col items-center justify-center relative">
              <div className="w-12 h-12 rounded-full border-2 border-brass-400/70 bg-felt-950/90 flex items-center justify-center shadow-brass-glow">
                <span className="font-display font-extrabold text-sm tracking-widest text-brass-300">
                  TC
                </span>
              </div>
              <span className="mt-2 font-display text-[9px] tracking-[0.22em] text-brass-400/80 uppercase">
                TICKER CLASH
              </span>
              <span className="mt-0.5 text-[7px] font-mono text-stone-500 tracking-widest">
                SOLANA · BLITZ
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
