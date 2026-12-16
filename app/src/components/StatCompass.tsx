"use client";

import React from "react";
import { ShieldCheck } from "lucide-react";
import { ALL_STATS_META, getStatPool } from "@/lib/engine";
import { StatKey, StatMode } from "@/lib/types";

interface StatCompassProps {
  activeStat: StatKey;
  statMode: StatMode;
  vrfSeedHex: string;
  round: number;
  warActive: boolean;
}

export function StatCompass({
  activeStat,
  statMode,
  vrfSeedHex,
  round,
  warActive,
}: StatCompassProps) {
  const pool = getStatPool(statMode);
  const idx = Math.max(0, pool.findIndex((s) => s.key === activeStat));
  const angle = (idx * 360) / pool.length;
  const current = ALL_STATS_META[activeStat];

  return (
    <div
      className={`flex items-center gap-3 px-3.5 py-2 rounded-2xl border bg-gradient-to-b from-walnut-800/95 to-walnut-950/95 shadow-lg ${
        warActive
          ? "border-red-500/80 war-active-ring"
          : "border-brass-500/50 shadow-brass-glow"
      }`}
    >
      {/* Physical Brass Dial — supports 4-way and 5-way stat pools */}
      <div className="relative w-12 h-12 rounded-full border-2 border-brass-400 bg-felt-950 flex items-center justify-center shadow-inner flex-shrink-0">
        {pool.map((s, i) => {
          const rad = ((i * 360) / pool.length - 90) * (Math.PI / 180);
          const x = 50 + Math.cos(rad) * 38;
          const y = 50 + Math.sin(rad) * 38;
          return (
            <span
              key={s.key}
              style={{ left: `${x}%`, top: `${y}%` }}
              className={`absolute -translate-x-1/2 -translate-y-1/2 text-[6.5px] font-mono leading-none ${
                s.key === activeStat ? "text-brass-200 font-bold" : "text-brass-400/55"
              }`}
            >
              {s.dialCode}
            </span>
          );
        })}
        <div
          className="w-1 h-8 transition-transform duration-500 ease-out flex flex-col items-center"
          style={{ transform: `rotate(${angle}deg)` }}
        >
          <div className="w-0 h-0 border-l-[4px] border-r-[4px] border-b-[11px] border-l-transparent border-r-transparent border-b-brass-300" />
          <div className="w-1.5 h-1.5 rounded-full bg-brass-200 -mt-0.5 shadow" />
        </div>
      </div>

      {/* Active Stat Readout */}
      <div className="min-w-[122px]">
        <div className="flex items-center gap-1 text-[9px] font-mono uppercase tracking-widest text-brass-400/80">
          <ShieldCheck className="w-3 h-3 text-emerald-400" />
          <span>{warActive ? "WAR STAT LOCKED" : "VRF ROUND STAT"}</span>
        </div>
        <div className="font-display font-bold text-base tracking-wider text-brass-200 leading-tight mt-0.5">
          {current.label}
        </div>
        <div className="text-[9px] font-mono text-stone-400 mt-0.5">
          R{round} · #{vrfSeedHex.slice(0, 6)}
        </div>
      </div>
    </div>
  );
}
