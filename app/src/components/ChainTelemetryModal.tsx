"use client";

import React from "react";
import { X, Zap, ShieldCheck, ExternalLink, Cpu, Radio, CheckCircle2 } from "lucide-react";
import { ChainTelemetryEvent } from "@/lib/types";
import { MAGICBLOCK_ER_RPC, PROGRAM_ID_STR } from "@/lib/solana";
import { isOnChainProgramConfigured } from "@/lib/onchain";

interface ChainTelemetryModalProps {
  events: ChainTelemetryEvent[];
  matchId: number;
  vrfSeedHex: string;
  walletConnected: boolean;
  isLiveOnChainMode: boolean;
  matchPdaStr?: string | null;
  onClose: () => void;
}

export function ChainTelemetryModal({
  events,
  matchId,
  vrfSeedHex,
  walletConnected,
  isLiveOnChainMode,
  matchPdaStr,
  onClose,
}: ChainTelemetryModalProps) {
  const erEvents = events.filter((e) => e.layer === "MagicBlock ER");
  const liveCount = events.filter((e) => e.isLiveOnChain).length;
  const avgLatencyMs =
    erEvents.length > 0
      ? Math.round(erEvents.reduce((a, b) => a + b.latencyMs, 0) / erEvents.length)
      : events.length > 0
      ? Math.round(events.reduce((a, b) => a + b.latencyMs, 0) / events.length)
      : 36;

  const programDeployed = isOnChainProgramConfigured();

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[85vh] overflow-y-auto table-scroll rounded-2xl border border-emerald-500/45 walnut-rail p-5 sm:p-6 text-stone-200 relative"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 rounded-lg bg-stone-900/75 border border-stone-700 hover:border-brass-400 text-stone-300"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="flex items-center gap-2.5 flex-wrap">
          <Zap className="w-5 h-5 text-emerald-400" />
          <div className="font-display text-lg sm:text-xl font-extrabold tracking-wider text-brass-200">
            SOLANA &amp; MAGICBLOCK TELEMETRY
          </div>
          <span
            className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold border ${
              isLiveOnChainMode
                ? "bg-emerald-500/20 border-emerald-400 text-emerald-200"
                : "bg-amber-500/15 border-amber-400/50 text-amber-200"
            }`}
          >
            {isLiveOnChainMode ? `LIVE DEVNET (${liveCount} TXs)` : "LOCAL SIMULATION"}
          </span>
        </div>
        <p className="text-xs text-stone-400 mt-1">
          {isLiveOnChainMode
            ? `Real verifiable transactions for Match #${matchId}. Click any tx hash to verify on Solana Devnet Explorer.`
            : programDeployed
            ? "Connect a Devnet wallet and enable On-Chain Mode in the lobby to broadcast live Solana transactions."
            : "Deploy the Anchor program and set NEXT_PUBLIC_PROGRAM_ID in app/.env.local to activate live Devnet transactions."}
        </p>

        {/* Summary Metrics */}
        <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono text-xs">
          <div className="rounded-xl bg-felt-950/90 border border-emerald-500/35 p-2.5">
            <div className="text-[9px] text-stone-400 uppercase">AVG EXECUTION</div>
            <div className="text-base font-bold text-emerald-400 mt-0.5">{avgLatencyMs} ms</div>
          </div>
          <div className="rounded-xl bg-felt-950/90 border border-emerald-500/35 p-2.5">
            <div className="text-[9px] text-stone-400 uppercase">ER GAS FEE</div>
            <div className="text-base font-bold text-emerald-300 mt-0.5">0 SOL</div>
          </div>
          <div className="rounded-xl bg-felt-950/90 border border-brass-500/35 p-2.5">
            <div className="text-[9px] text-stone-400 uppercase">VRF SEED</div>
            <div className="text-xs font-bold text-brass-200 mt-1 truncate">
              0x{vrfSeedHex.slice(0, 12)}…
            </div>
          </div>
          <div className="rounded-xl bg-felt-950/90 border border-brass-500/35 p-2.5">
            <div className="text-[9px] text-stone-400 uppercase">SIGNER MODE</div>
            <div className="text-xs font-bold text-sky-300 mt-1">
              {isLiveOnChainMode
                ? "Zero-Popup Session"
                : walletConnected
                ? "Wallet Ready"
                : "Quick Play"}
            </div>
          </div>
        </div>

        {/* Endpoints & Program Info */}
        <div className="mt-3 rounded-xl bg-black/45 border border-stone-800 p-3 font-mono text-[10.5px] space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-stone-400">Anchor Program ID:</span>
            {programDeployed ? (
              <a
                href={`https://explorer.solana.com/address/${PROGRAM_ID_STR}?cluster=devnet`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-brass-300 hover:underline inline-flex items-center gap-1"
              >
                {PROGRAM_ID_STR.slice(0, 10)}…{PROGRAM_ID_STR.slice(-6)}
                <ExternalLink className="w-3 h-3" />
              </a>
            ) : (
              <span className="text-amber-300">Not deployed yet (placeholder ID)</span>
            )}
          </div>
          {matchPdaStr && (
            <div className="flex items-center justify-between gap-2">
              <span className="text-stone-400">Live Match PDA:</span>
              <a
                href={`https://explorer.solana.com/address/${matchPdaStr}?cluster=devnet`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-emerald-300 hover:underline inline-flex items-center gap-1"
              >
                {matchPdaStr.slice(0, 10)}…{matchPdaStr.slice(-6)}
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          )}
          <div className="flex items-center justify-between gap-2">
            <span className="text-stone-400">MagicBlock ER Endpoint:</span>
            <span className="text-emerald-300">{MAGICBLOCK_ER_RPC}</span>
          </div>
        </div>

        {/* Live Instruction Stream */}
        <div className="mt-4">
          <div className="text-[10px] font-mono uppercase tracking-widest text-brass-400 mb-2 flex items-center gap-1.5">
            <Radio className="w-3 h-3 text-emerald-400" />
            INSTRUCTION TRACE ({events.length} EVENTS)
          </div>
          <div className="space-y-1.5 max-h-[260px] overflow-y-auto table-scroll pr-1">
            {events.map((ev) => (
              <div
                key={ev.id}
                className={`rounded-lg border px-3 py-2 flex flex-wrap items-center justify-between gap-2 font-mono text-[10.5px] ${
                  ev.isLiveOnChain
                    ? "bg-emerald-950/35 border-emerald-500/45"
                    : "bg-black/50 border-stone-800/90"
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${
                      ev.layer === "MagicBlock ER"
                        ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                        : ev.layer === "MagicBlock VRF"
                        ? "bg-purple-500/20 text-purple-300 border border-purple-500/40"
                        : "bg-amber-500/20 text-amber-300 border border-amber-500/40"
                    }`}
                  >
                    {ev.layer === "MagicBlock ER"
                      ? "ER"
                      : ev.layer === "MagicBlock VRF"
                      ? "VRF"
                      : "L1"}
                  </span>
                  <span className="text-brass-200 font-semibold">{ev.instruction}</span>
                  <span className="text-stone-300 truncate max-w-[230px]">{ev.detail}</span>
                </div>
                <div className="flex items-center gap-2.5 text-[10px] flex-shrink-0">
                  <span className="text-emerald-400 inline-flex items-center gap-0.5">
                    <Cpu className="w-3 h-3" />
                    {ev.latencyMs}ms
                  </span>
                  <span className="text-stone-400">{ev.feeSol}</span>
                  {ev.isLiveOnChain ? (
                    <a
                      href={`https://explorer.solana.com/tx/${ev.hash}?cluster=devnet`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-emerald-300 hover:underline inline-flex items-center gap-1 font-bold"
                    >
                      <CheckCircle2 className="w-3 h-3" />
                      {ev.hash.slice(0, 8)}…
                      <ExternalLink className="w-2.5 h-2.5" />
                    </a>
                  ) : (
                    <span className="text-stone-500 inline-flex items-center gap-0.5">
                      <ShieldCheck className="w-3 h-3 text-stone-500" />
                      {ev.hash.slice(0, 8)}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
