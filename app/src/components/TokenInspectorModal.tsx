"use client";

import React from "react";
import { X, ExternalLink, Flame, TrendingUp, TrendingDown } from "lucide-react";
import { TokenCardData } from "@/lib/types";
import { formatCompactUsd, formatTokenPrice } from "@/lib/engine";

interface TokenInspectorModalProps {
  card: TokenCardData;
  onClose: () => void;
}

export function TokenInspectorModal({ card, onClose }: TokenInspectorModalProps) {
  const min = Math.min(...card.sparkline);
  const max = Math.max(...card.sparkline);
  const range = max - min || 1;
  const w = 360;
  const h = 92;
  const pts = card.sparkline.map((p, i) => {
    const x = (i / Math.max(1, card.sparkline.length - 1)) * w;
    const y = h - 8 - ((p - min) / range) * (h - 16);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });
  const path = `M ${pts.join(" L ")}`;
  const area = `${path} L ${w},${h} L 0,${h} Z`;
  const stroke = card.change7d >= 0 ? "#34d399" : "#f87171";

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-brass-500/60 walnut-rail p-5 text-stone-200 relative shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 rounded-lg bg-stone-900/75 border border-stone-700 hover:border-brass-400 text-stone-300"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Token Crest Header */}
        <div className="flex items-center gap-3">
          <div
            className="w-12 h-12 rounded-full border-2 border-brass-400/75 bg-stone-950 overflow-hidden flex items-center justify-center"
            style={{ boxShadow: `0 0 18px ${card.accent}55` }}
          >
            {card.image ? (
              <img src={card.image} alt={card.symbol} className="w-full h-full object-cover" />
            ) : (
              <span className="font-mono font-bold text-sm" style={{ color: card.accent }}>
                {card.symbol.slice(0, 3)}
              </span>
            )}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-display text-xl font-extrabold tracking-wider text-brass-200">
                {card.symbol}
              </span>
              {card.marketCapRank && (
                <span className="px-2 py-0.5 rounded bg-black/55 border border-brass-600/40 font-mono text-[10px] text-brass-300">
                  RANK #{card.marketCapRank}
                </span>
              )}
              {card.isTrending && (
                <span className="px-2 py-0.5 rounded-full bg-amber-500/20 border border-amber-400/50 text-amber-300 inline-flex items-center gap-0.5 text-[9px] font-bold uppercase">
                  <Flame className="w-2.5 h-2.5" />
                  TRENDING
                </span>
              )}
            </div>
            <div className="text-xs text-stone-400 mt-0.5">
              {card.name} · Snapshot Price:{" "}
              <span className="font-mono text-stone-100 font-semibold">
                {formatTokenPrice(card.currentPrice)}
              </span>
            </div>
          </div>
        </div>

        {/* Expanded 7D Chart */}
        <div className="mt-4 rounded-xl border border-brass-600/30 bg-felt-950/90 p-3">
          <div className="flex items-center justify-between text-[10px] font-mono text-stone-400 mb-2">
            <span>7-DAY COINGECKO SPARKLINE</span>
            <span
              className={`inline-flex items-center gap-1 font-bold ${
                card.change7d >= 0 ? "text-emerald-400" : "text-rose-400"
              }`}
            >
              {card.change7d >= 0 ? (
                <TrendingUp className="w-3 h-3" />
              ) : (
                <TrendingDown className="w-3 h-3" />
              )}
              {card.change7d >= 0 ? "+" : ""}
              {card.change7d.toFixed(2)}%
            </span>
          </div>
          <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-24 overflow-visible">
            <defs>
              <linearGradient id="inspectorGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={stroke} stopOpacity="0.34" />
                <stop offset="100%" stopColor={stroke} stopOpacity="0.0" />
              </linearGradient>
            </defs>
            <path d={area} fill="url(#inspectorGrad)" />
            <path d={path} fill="none" stroke={stroke} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>

        {/* 5 Live Market Metrics */}
        <div className="mt-3 grid grid-cols-2 gap-2 font-mono">
          <div className="rounded-lg bg-black/45 border border-stone-800 p-2.5">
            <div className="text-[9px] text-stone-500 uppercase">24H CHANGE</div>
            <div className={`text-sm font-bold mt-0.5 ${card.change24h >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
              {card.change24h >= 0 ? "+" : ""}{card.change24h.toFixed(2)}%
            </div>
          </div>
          <div className="rounded-lg bg-black/45 border border-stone-800 p-2.5">
            <div className="text-[9px] text-stone-500 uppercase">VOL / MCAP RATIO</div>
            <div className="text-sm font-bold text-amber-300 mt-0.5">
              {card.volMcapPct.toFixed(2)}%
            </div>
          </div>
          <div className="rounded-lg bg-black/45 border border-stone-800 p-2.5">
            <div className="text-[9px] text-stone-500 uppercase">24H VOLUME</div>
            <div className="text-sm font-bold text-stone-100 mt-0.5">
              {formatCompactUsd(card.volumeUsd)}
            </div>
          </div>
          <div className="rounded-lg bg-black/45 border border-stone-800 p-2.5">
            <div className="text-[9px] text-stone-500 uppercase">MARKET CAP</div>
            <div className="text-sm font-bold text-stone-100 mt-0.5">
              {formatCompactUsd(card.marketCapUsd)}
            </div>
          </div>
        </div>

        <div className="mt-4 flex items-center justify-between gap-2">
          <span className="text-[10px] font-mono text-stone-500">
            Data locked at match start via CoinGecko
          </span>
          <a
            href={`https://www.coingecko.com/en/coins/${encodeURIComponent(card.id)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg brass-plate text-walnut-950 font-mono text-[11px] font-bold uppercase tracking-wider hover:brightness-110 transition"
          >
            CoinGecko
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      </div>
    </div>
  );
}
