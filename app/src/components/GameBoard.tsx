"use client";

import React, { useEffect, useState, useCallback, useMemo } from "react";
import { useWallet } from "@solana/wallet-adapter-react";
import {
  BookOpen,
  Trophy,
  Volume2,
  VolumeX,
  Music,
  Zap,
  Repeat2,
  RefreshCw,
  Swords,
  Crown,
  Layers,
  Radio,
  Sparkles,
  Vault,
  RotateCcw,
  BarChart3,
  ArrowRight,
  Award,
  Coins,
  Cpu,
  Link2,
  CheckCircle2,
} from "lucide-react";
import {
  DeckResponse,
  DeckTheme,
  GameMode,
  GameState,
  LeaderboardEntry,
  MatchConfig,
  RevealOutcome,
  StatMode,
  TokenCardData,
  TrophyCard,
} from "@/lib/types";
import {
  ALL_STATS_META,
  DECK_THEME_LABELS,
  SEATS,
  applySwap,
  buildWinnerTrophy,
  commitHumanAndBots,
  continueFromIntermission,
  createInitialMatch,
  evaluateRevealedTable,
  resolveRevealedRound,
  toggleHumanDoubleDown,
} from "@/lib/engine";
import { shortenWallet } from "@/lib/solana";
import {
  OnChainSession,
  fetchDevnetLeaderboard,
  isOnChainProgramConfigured,
  launchOnChainMatch,
  recordMatchResultOnChain,
  sendZeroPopupGameplayTx,
} from "@/lib/onchain";
import { sfx } from "@/lib/sound";
import { ClientWalletButton } from "./ClientWalletButton";
import { TokenCard } from "./TokenCard";
import { StatCompass } from "./StatCompass";
import { RulesModal } from "./RulesModal";
import { LeaderboardModal } from "./LeaderboardModal";
import { LiveRoundStatsBar, MatchStatsModal, ScorecardTable } from "./ScorecardPanel";
import { TokenInspectorModal } from "./TokenInspectorModal";
import { TrophyVaultModal } from "./TrophyVaultModal";
import { ChainTelemetryModal } from "./ChainTelemetryModal";

const TROPHY_STORAGE_KEY = "ticker_clash_trophies_v1";

const DEFAULT_LEADERBOARD: LeaderboardEntry[] = [
  { wallet: "7xKp…9mQw", label: "SolanaShark", wins: 12, matches: 16, bestVault: 32, badgeTier: "Gold" },
  { wallet: "4vRn…2zLt", label: "MagicDealer", wins: 7, matches: 11, bestVault: 28, badgeTier: "Silver" },
  { wallet: "9cBm…5pYx", label: "GeckoWhale", wins: 4, matches: 9, bestVault: 22, badgeTier: "Silver" },
  { wallet: "2kDf…8hJw", label: "BlitzRunner", wins: 2, matches: 6, bestVault: 16, badgeTier: "Bronze" },
];

const ROUND_PRESETS = [6, 9, 12, 18, 24];

function OpponentRack({
  seatIndex,
  handCount,
  roundsWon,
  vaultScore,
  setWins,
  setsToWin,
  isSetMode,
  isContender,
  swapAvailable,
  doubleAvailable,
  isDoubledNow,
  isWinner,
}: {
  seatIndex: number;
  handCount: number;
  roundsWon: number;
  vaultScore: number;
  setWins: number;
  setsToWin: number;
  isSetMode: boolean;
  isContender: boolean;
  swapAvailable: boolean;
  doubleAvailable: boolean;
  isDoubledNow: boolean;
  isWinner: boolean;
}) {
  const info = SEATS[seatIndex];
  const visibleBacks = Math.min(handCount, 6);

  return (
    <div
      title={info.personality}
      className={`rounded-xl border px-3 py-2 backdrop-blur-sm transition-all ${
        isDoubledNow
          ? "bg-rose-950/60 border-rose-400 shadow-[0_0_20px_rgba(244,63,94,0.45)]"
          : isWinner
          ? "bg-brass-500/20 border-brass-300 shadow-brass-glow"
          : isContender
          ? "bg-walnut-900/85 border-brass-600/45 shadow-lg"
          : "bg-walnut-950/70 border-stone-800/80 opacity-75"
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className="w-2.5 h-2.5 rounded-full ring-2 ring-black/60 flex-shrink-0"
            style={{ backgroundColor: handCount === 0 ? "#57534e" : info.avatarColor }}
          />
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="font-display text-xs font-bold tracking-wider text-brass-200 leading-none truncate">
                {info.name}
              </span>
              {isDoubledNow && (
                <span className="px-1.5 py-0.5 rounded bg-rose-500 text-white font-mono text-[8px] font-extrabold">
                  2X!
                </span>
              )}
            </div>
            <div className="text-[9px] text-stone-400 mt-0.5 truncate">
              W:{roundsWon} · Held:{handCount} · {info.title.split("·")[1]?.trim()}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1 flex-shrink-0">
          {swapAvailable && (
            <span
              title="Brass Swap unused"
              className="w-4 h-4 rounded-full brass-plate text-walnut-950 text-[8px] font-bold flex items-center justify-center shadow"
            >
              S
            </span>
          )}
          {doubleAvailable && (
            <span
              title="2x Double Down chip unused"
              className="w-4 h-4 rounded-full bg-rose-600 border border-rose-300 text-white text-[7.5px] font-bold flex items-center justify-center shadow"
            >
              2x
            </span>
          )}
          <span
            title="Captured Vault Points"
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-black/60 border border-brass-500/35 font-mono text-xs font-bold text-brass-200"
          >
            <Vault className="w-3 h-3 text-brass-400" />
            {vaultScore}
          </span>
        </div>
      </div>

      <div className="mt-2 flex items-center justify-between gap-2">
        <div className="flex items-center">
          {visibleBacks > 0 ? (
            <div className="flex -space-x-2.5">
              {Array.from({ length: visibleBacks }).map((_, i) => (
                <div
                  key={i}
                  className="w-5 h-7 rounded-[3px] border border-brass-400/60 card-back-pattern shadow"
                  style={{ transform: `rotate(${(i - (visibleBacks - 1) / 2) * 4}deg)` }}
                />
              ))}
            </div>
          ) : (
            <span className="text-[9px] font-mono text-stone-500 uppercase">Hand Empty</span>
          )}
        </div>

        {isSetMode && (
          <div className="flex items-center gap-1" title={`Sets Won: ${setWins}/${setsToWin}`}>
            {Array.from({ length: setsToWin }).map((_, i) => (
              <span
                key={i}
                className={`w-2.5 h-2.5 rounded-full border ${
                  i < setWins
                    ? "bg-brass-300 border-brass-200 shadow-[0_0_8px_rgba(235,208,127,0.8)]"
                    : "bg-black/60 border-brass-600/40"
                }`}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function GameBoard() {
  const { publicKey, connected, sendTransaction } = useWallet();

  const [deckData, setDeckData] = useState<DeckResponse | null>(null);
  const [loadingDeck, setLoadingDeck] = useState(true);
  const [config, setConfig] = useState<MatchConfig>({
    gameMode: "rounds",
    statMode: "balanced_volmcap",
    deckTheme: "full",
    targetRounds: 6,
    setsToWin: 2,
  });

  const [game, setGame] = useState<GameState | null>(null);
  const [soundOn, setSoundOn] = useState(true);
  const [musicOn, setMusicOn] = useState(true);
  const [showRules, setShowRules] = useState(false);
  const [showLeaderboard, setShowLeaderboard] = useState(false);
  const [showStatsModal, setShowStatsModal] = useState(false);
  const [showTrophies, setShowTrophies] = useState(false);
  const [showTelemetry, setShowTelemetry] = useState(false);
  const [inspectedCard, setInspectedCard] = useState<TokenCardData | null>(null);

  const [revealFlipped, setRevealFlipped] = useState(false);
  const [revealHighlighted, setRevealHighlighted] = useState(false);

  const [statusBanner, setStatusBanner] = useState<string>(
    "Select a card from your hand to clash on the active stat."
  );

  const [trophies, setTrophies] = useState<TrophyCard[]>([]);
  const [justEarnedTrophy, setJustEarnedTrophy] = useState<TrophyCard | null>(null);
  const [localWins, setLocalWins] = useState(0);
  const [localMatches, setLocalMatches] = useState(0);
  const [localBestVault, setLocalBestVault] = useState(0);
  const [onChainSession, setOnChainSession] = useState<OnChainSession | null>(null);
  const [onChainBusy, setOnChainBusy] = useState(false);
  const [onChainRecorded, setOnChainRecorded] = useState(false);
  const [onChainLeaderboard, setOnChainLeaderboard] = useState<LeaderboardEntry[]>([]);

  // Sync live Devnet leaderboard PDAs when program is deployed
  useEffect(() => {
    if (isOnChainProgramConfigured()) {
      fetchDevnetLeaderboard(publicKey).then((rows) => {
        if (rows.length > 0) setOnChainLeaderboard(rows);
      });
    }
  }, [publicKey, showLeaderboard]);

  // Load saved trophies from localStorage on client
  useEffect(() => {
    try {
      const raw = localStorage.getItem(TROPHY_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as TrophyCard[];
        if (Array.isArray(parsed)) {
          setTrophies(parsed);
          setLocalWins(parsed.length);
          const best = parsed.reduce((m, t) => Math.max(m, t.vaultScore), 0);
          setLocalBestVault(best);
        }
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const fetchDeck = useCallback(
    async (theme: DeckTheme, force = false): Promise<DeckResponse | null> => {
      setLoadingDeck(true);
      try {
        const res = await fetch(
          `/api/deck?theme=${theme}${force ? "&refresh=1" : ""}`,
          { cache: "no-store" }
        );
        const json: DeckResponse = await res.json();
        setDeckData(json);
        return json;
      } catch {
        return null;
      } finally {
        setLoadingDeck(false);
      }
    },
    []
  );

  // Refetch deck automatically whenever user switches Deck Theme in lobby
  useEffect(() => {
    if (!game) {
      fetchDeck(config.deckTheme, false);
    }
  }, [config.deckTheme, fetchDeck, game]);

  // Unlock and fade in warm casino lounge jazz on first user gesture
  useEffect(() => {
    const unlockMusic = () => {
      if (sfx.musicEnabled) {
        sfx.startLoungeMusic();
      }
      window.removeEventListener("pointerdown", unlockMusic);
      window.removeEventListener("keydown", unlockMusic);
    };
    window.addEventListener("pointerdown", unlockMusic, { once: true });
    window.addEventListener("keydown", unlockMusic, { once: true });
    return () => {
      window.removeEventListener("pointerdown", unlockMusic);
      window.removeEventListener("keydown", unlockMusic);
      sfx.stopLoungeMusic();
    };
  }, []);

  const startQuickPlay = useCallback(
    async (reshufflePool = false) => {
      const activeDeck = reshufflePool
        ? (await fetchDeck(config.deckTheme, false)) || deckData
        : deckData;
      if (!activeDeck) return;
      if (sfx.musicEnabled) sfx.startLoungeMusic();
      sfx.playCardShuffle();
      const fresh = createInitialMatch(activeDeck.cards, config);
      setGame(fresh);
      setJustEarnedTrophy(null);
      setRevealFlipped(false);
      setRevealHighlighted(false);
      const statLabel = ALL_STATS_META[fresh.stat].label;
      setOnChainSession(null);
      setOnChainRecorded(false);
      setStatusBanner(
        `Round 1 (${DECK_THEME_LABELS[config.deckTheme]}) — Active Stat: ${statLabel}.`
      );
    },
    [deckData, config, fetchDeck]
  );

  const startOnChainPlay = useCallback(async () => {
    if (!connected || !publicKey || !sendTransaction || !deckData) return;
    if (!isOnChainProgramConfigured()) {
      setStatusBanner("Deploy the Anchor program & set NEXT_PUBLIC_PROGRAM_ID in app/.env.local first.");
      return;
    }
    setOnChainBusy(true);
    try {
      const activeDeck = (await fetchDeck(config.deckTheme, false)) || deckData;
      if (sfx.musicEnabled) sfx.startLoungeMusic();
      const fresh = createInitialMatch(activeDeck.cards, config);
      setStatusBanner("Approve 1 Devnet transaction in Phantom to initialize Match PDA & Zero-Popup Session Key...");
      const { session, telemetry } = await launchOnChainMatch(
        { publicKey, sendTransaction },
        fresh.matchId,
        fresh.deck,
        config,
        fresh.vrfSeedHex
      );
      sfx.playCardShuffle();
      setOnChainSession(session);
      setOnChainRecorded(false);
      setJustEarnedTrophy(null);
      setRevealFlipped(false);
      setRevealHighlighted(false);
      setGame({
        ...fresh,
        telemetry: [...telemetry, ...fresh.telemetry].slice(0, 24),
      });
      setStatusBanner(
        `LIVE ON-CHAIN MATCH #${fresh.matchId} · Session Key active (0 popups)! Round 1 → ${ALL_STATS_META[fresh.stat].label}`
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Transaction cancelled";
      setStatusBanner(`On-Chain Launch aborted: ${msg.slice(0, 90)}`);
    } finally {
      setOnChainBusy(false);
    }
  }, [connected, publicKey, sendTransaction, deckData, config, fetchDeck]);

  const handleRecordOnChainResult = useCallback(async () => {
    if (!connected || !publicKey || !sendTransaction || !onChainSession || !game || onChainRecorded) return;
    setOnChainBusy(true);
    try {
      const ev = await recordMatchResultOnChain(
        { publicKey, sendTransaction },
        onChainSession,
        game.round
      );
      setOnChainRecorded(true);
      setGame((prev) =>
        prev ? { ...prev, telemetry: [ev, ...prev.telemetry].slice(0, 24) } : prev
      );
      setStatusBanner("Match result permanently recorded to your Solana Devnet PlayerProfile PDA!");
      const updatedLb = await fetchDevnetLeaderboard(publicKey);
      if (updatedLb.length > 0) setOnChainLeaderboard(updatedLb);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Record tx failed";
      setStatusBanner(`Could not record on Devnet: ${msg.slice(0, 80)}`);
    } finally {
      setOnChainBusy(false);
    }
  }, [connected, publicKey, sendTransaction, onChainSession, game, onChainRecorded]);

  const revealOutcome: RevealOutcome | null = useMemo(() => {
    if (!game || game.phase !== "revealing") return null;
    return evaluateRevealedTable(game);
  }, [game]);

  // Auto-resolve bot-only rounds if human has 0 cards left in current deal or is out of a War
  useEffect(() => {
    if (!game) return;
    if ((game.phase === "selecting" || game.phase === "war") && !game.contenders[0]) {
      const timer = setTimeout(() => {
        sfx.playCardSnap();
        const committed = commitHumanAndBots(game, null);
        setGame(committed);
        setRevealFlipped(false);
        setRevealHighlighted(false);
      }, 850);
      return () => clearTimeout(timer);
    }
  }, [game]);

  // 3-Step Tactile Reveal Timeline
  useEffect(() => {
    if (!game || game.phase !== "revealing") return;
    const outcome = evaluateRevealedTable(game);

    const flipTimer = setTimeout(() => {
      sfx.playCardFlip();
      setRevealFlipped(true);
    }, 260);

    const highlightTimer = setTimeout(() => {
      setRevealHighlighted(true);
      if (outcome.isWarTrigger) {
        sfx.playWarSlam();
        setStatusBanner(
          `⚔ TIE ON ${ALL_STATS_META[game.stat].label} (${outcome.winningValue}) — ENTERING WAR!`
        );
      } else if (outcome.winnerSeat !== null) {
        sfx.playCardSweep(outcome.winnerSeat === 0);
        const dblTag = outcome.winnerDoubled ? " [2x DOUBLE DOWN!]" : "";
        setStatusBanner(
          `★ ${SEATS[outcome.winnerSeat].name} WINS WITH ${outcome.winningSymbol} (${outcome.winningValue}) — +${outcome.effectiveWinnerPoints} PTS${dblTag}`
        );
      }
    }, 780);

    const resolveTimer = setTimeout(() => {
      const next = resolveRevealedRound(game);
      if (next.phase === "war") {
        setStatusBanner(
          next.contenders[0]
            ? "⚔ WAR TIEBREAKER! Play one more card on the same stat to sweep the pot!"
            : "⚔ WAR between bots! Resolving tiebreaker..."
        );
      } else if (next.phase === "intermission" && next.intermission) {
        sfx.playSetOrMatchEnd(next.intermission.leaderSeat === 0);
        setStatusBanner(next.intermission.subtitle);
      } else if (next.phase === "finished") {
        const humanWon = next.winner === 0;
        sfx.playSetOrMatchEnd(humanWon);
        setLocalMatches((m) => m + 1);
        const nextWins = humanWon ? localWins + 1 : localWins;
        if (humanWon) {
          setLocalWins(nextWins);
          const walletLabel = publicKey ? shortenWallet(publicKey.toBase58()) : "Local Table";
          const trophy = buildWinnerTrophy(next, walletLabel, nextWins);
          if (trophy) {
            setJustEarnedTrophy(trophy);
            setTrophies((prev) => {
              const updated = [trophy, ...prev].slice(0, 24);
              try {
                localStorage.setItem(TROPHY_STORAGE_KEY, JSON.stringify(updated));
              } catch {
                // ignore
              }
              return updated;
            });
          }
        }
        setLocalBestVault((b) => Math.max(b, next.totalVault[0]));
        setStatusBanner(
          humanWon
            ? "🏆 VICTORY! Your MVP Token Card was stamped into your Trophy Vault!"
            : `${SEATS[next.winner!].name} won the match. Review final stats or deal a fresh deck!`
        );
      } else {
        const w = next.lastRoundWinner;
        const statLabel = ALL_STATS_META[next.stat].label;
        if (next.botActionNote) {
          sfx.playSwapCoin();
          setStatusBanner(`${next.botActionNote} (Round ${next.round})`);
        } else {
          sfx.playCompassTick();
          setStatusBanner(
            `${w !== null ? SEATS[w].name : "Winner"} banked the pot · Round ${next.round} → ${statLabel}.`
          );
        }
      }
      setGame(next);
      setRevealFlipped(false);
      setRevealHighlighted(false);
    }, 2350);

    return () => {
      clearTimeout(flipTimer);
      clearTimeout(highlightTimer);
      clearTimeout(resolveTimer);
    };
  }, [game, localWins, publicKey]);

  const handlePlayCard = (handIndex: number) => {
    if (!game) return;
    if (game.phase !== "selecting" && game.phase !== "war") return;
    if (!game.contenders[0]) return;
    const playedCard = game.deck[game.hands[0][handIndex]];
    const wasDoubled = game.doubleActive[0];
    sfx.playCardSnap();
    const committed = commitHumanAndBots(game, handIndex);
    setGame(committed);
    setRevealFlipped(false);
    setRevealHighlighted(false);
    setStatusBanner(
      committed.botActionNote
        ? `${committed.botActionNote} Revealing clash...`
        : "Cards placed on the felt — revealing clash..."
    );

    // Fire zero-popup session-key tx in parallel if playing an On-Chain Match
    if (onChainSession && playedCard) {
      sendZeroPopupGameplayTx(onChainSession, game.round, {
        type: "play_and_resolve",
        handIndex,
        symbol: playedCard.symbol,
        doubled: wasDoubled,
      })
        .then((ev) => {
          setGame((prev) =>
            prev ? { ...prev, telemetry: [ev, ...prev.telemetry].slice(0, 24) } : prev
          );
        })
        .catch(() => {
          // Keep tabletop UI smooth even if Devnet RPC rate-limits a round
        });
    }
  };

  const handleSwap = () => {
    if (!game || game.phase !== "selecting" || game.swapUsed[0] || game.warDepth > 0) return;
    sfx.playSwapCoin();
    const updated = applySwap(game, 0);
    setGame(updated);
    const label = ALL_STATS_META[updated.stat].label;
    setStatusBanner(`Brass Swap spent! Stat re-rolled to ${label}.`);

    if (onChainSession) {
      sendZeroPopupGameplayTx(onChainSession, game.round, {
        type: "swap",
        newStatLabel: label,
      })
        .then((ev) => {
          setGame((prev) =>
            prev ? { ...prev, telemetry: [ev, ...prev.telemetry].slice(0, 24) } : prev
          );
        })
        .catch(() => {});
    }
  };

  const handleToggleDouble = () => {
    if (!game || game.phase !== "selecting" || game.doubleUsed[0] || game.warDepth > 0) return;
    sfx.playDoubleChip();
    const updated = toggleHumanDoubleDown(game);
    setGame(updated);
    setStatusBanner(
      updated.doubleActive[0]
        ? "🔥 2x DOUBLE DOWN ARMED! Win for double Vault points, or lose -1 Vault penalty."
        : "2x Double Down chip returned to your stack."
    );
  };

  const handleContinueIntermission = () => {
    if (!game || game.phase !== "intermission") return;
    sfx.playCardShuffle();
    const next = continueFromIntermission(game);
    setGame(next);
    const statLabel = ALL_STATS_META[next.stat].label;
    setStatusBanner(
      next.config.gameMode === "sets"
        ? `Set ${next.currentSet} dealt (Swaps & 2x Chips refreshed) · Round ${next.round} → ${statLabel}.`
        : `Deal #${next.dealNumber} dealt · Round ${next.round} / ${next.config.targetRounds} → ${statLabel}.`
    );
  };

  const toggleSound = () => {
    sfx.enabled = !soundOn;
    setSoundOn(!soundOn);
  };

  const toggleMusic = () => {
    const next = !musicOn;
    setMusicOn(next);
    sfx.setMusicEnabled(next);
  };

  const leaderboardEntries: LeaderboardEntry[] = useMemo(() => {
    const myWallet = publicKey ? shortenWallet(publicKey.toBase58()) : "Local Table";
    const myTier: LeaderboardEntry["badgeTier"] =
      localWins >= 10 ? "Gold" : localWins >= 3 ? "Silver" : localWins >= 1 ? "Bronze" : "Challenger";
    if (onChainLeaderboard.length > 0) {
      return onChainLeaderboard;
    }
    const list: LeaderboardEntry[] = [
      ...DEFAULT_LEADERBOARD,
      {
        wallet: myWallet,
        label: connected ? "Your Wallet" : "You (Quick Play)",
        wins: localWins,
        matches: localMatches,
        bestVault: localBestVault,
        badgeTier: myTier,
        isYou: true,
      },
    ];
    return list.sort((a, b) => b.wins - a.wins || b.bestVault - a.bestVault);
  }, [publicKey, connected, localWins, localMatches, localBestVault, onChainLeaderboard]);

  const canHumanPlay =
    !!game &&
    (game.phase === "selecting" || game.phase === "war") &&
    game.contenders[0] &&
    game.hands[0].length > 0;

  const canSwap =
    !!game &&
    game.phase === "selecting" &&
    game.contenders[0] &&
    !game.swapUsed[0] &&
    game.warDepth === 0;

  const canDouble =
    !!game &&
    game.phase === "selecting" &&
    game.contenders[0] &&
    !game.doubleUsed[0] &&
    game.warDepth === 0;

  const isSetMode = game?.config.gameMode === "sets";
  const latestTel = game?.telemetry[0];

  return (
    <div className="min-h-screen flex flex-col justify-between p-2 sm:p-4 max-w-[1440px] mx-auto gap-3">
      {/* ==================== TOP WOODEN HEADER RAIL ==================== */}
      <header className="walnut-rail rounded-2xl border border-brass-500/40 px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl brass-plate flex items-center justify-center shadow-brass-glow">
            <Swords className="w-5 h-5 text-walnut-950" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="font-display font-extrabold text-lg sm:text-xl tracking-widest text-brass-200 leading-none">
                TICKER CLASH
              </h1>
              <button
                type="button"
                onClick={() => game && setShowTelemetry(true)}
                title="Inspect MagicBlock Ephemeral Rollup & VRF execution trace"
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono bg-emerald-500/15 border border-emerald-400/40 text-emerald-300 hover:bg-emerald-500/25 transition"
              >
                <Zap className="w-3 h-3" />
                {latestTel
                  ? `ER ${latestTel.latencyMs}ms · 0 FEE`
                  : "MAGICBLOCK ER · 0 FEE"}
              </button>
            </div>
            <div className="flex items-center gap-2 mt-1 text-[10px] font-mono text-stone-400">
              <span className="inline-flex items-center gap-1">
                <Radio className="w-3 h-3 text-emerald-400" />
                {deckData?.source === "coingecko-analyst"
                  ? "COINGECKO ANALYST LIVE"
                  : deckData?.source === "coingecko-demo"
                  ? "COINGECKO DEMO LIVE"
                  : "SNAPSHOT DECK READY"}
              </span>
              <span>·</span>
              <span>{DECK_THEME_LABELS[game ? game.config.deckTheme : config.deckTheme].toUpperCase()}</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {game && (
            <>
              <button
                onClick={() => setShowTelemetry(true)}
                title="Live MagicBlock ER & VRF Chain Telemetry"
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-emerald-950/60 border border-emerald-500/40 hover:border-emerald-300 text-xs font-mono text-emerald-300 transition"
              >
                <Cpu className="w-3.5 h-3.5" />
                <span className="hidden xl:inline">Chain Trace</span>
              </button>
              <button
                onClick={() => setShowStatsModal(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-walnut-950/80 border border-brass-600/40 hover:border-brass-300 text-xs font-medium text-brass-200 transition"
              >
                <BarChart3 className="w-3.5 h-3.5" />
                Stats
              </button>
              <button
                onClick={() => {
                  setGame(null);
                  setRevealFlipped(false);
                  setRevealHighlighted(false);
                }}
                title="Restart match & return to mode selection"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-walnut-950/80 border border-brass-600/40 hover:border-brass-300 text-xs font-medium text-brass-200 transition"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Restart
              </button>
            </>
          )}
          <button
            onClick={() => setShowTrophies(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-walnut-950/80 border border-brass-600/40 hover:border-brass-300 text-xs font-medium text-brass-200 transition"
          >
            <Award className="w-3.5 h-3.5 text-amber-300" />
            Trophies{trophies.length > 0 ? ` (${trophies.length})` : ""}
          </button>
          <button
            onClick={() => setShowRules(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-walnut-950/80 border border-brass-600/40 hover:border-brass-300 text-xs font-medium text-brass-200 transition"
          >
            <BookOpen className="w-3.5 h-3.5" />
            Rules
          </button>
          <button
            onClick={() => setShowLeaderboard(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-walnut-950/80 border border-brass-600/40 hover:border-brass-300 text-xs font-medium text-brass-200 transition"
          >
            <Trophy className="w-3.5 h-3.5" />
            Leaderboard
          </button>
          <button
            onClick={toggleMusic}
            title={musicOn ? "Mute Lounge Music" : "Play Lounge Music"}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium transition ${
              musicOn
                ? "bg-brass-500/20 border-brass-400/70 text-brass-200"
                : "bg-walnut-950/80 border-stone-700 text-stone-500 hover:border-brass-400"
            }`}
          >
            <Music className="w-3.5 h-3.5" />
            <span className="hidden md:inline">{musicOn ? "Jazz On" : "Jazz Off"}</span>
          </button>
          <button
            onClick={toggleSound}
            title={soundOn ? "Mute Card SFX" : "Unmute Card SFX"}
            className={`p-2 rounded-lg border transition ${
              soundOn
                ? "bg-walnut-950/80 border-brass-600/40 hover:border-brass-300 text-brass-200"
                : "bg-walnut-950/80 border-stone-700 text-stone-500 hover:border-brass-400"
            }`}
          >
            {soundOn ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>
          <ClientWalletButton />
        </div>
      </header>

      {/* ==================== MAIN TABLETOP ARENA ==================== */}
      <main className="relative flex-1 rounded-[26px] p-2.5 sm:p-3.5 walnut-rail border border-brass-500/45">
        <div className="relative w-full h-full min-h-[670px] rounded-[18px] baize-table shadow-table-inset border border-brass-400/35 p-3 sm:p-5 flex flex-col justify-between overflow-hidden">
          <div className="pointer-events-none absolute inset-3 rounded-[14px] border border-dashed border-brass-400/15" />

          {!game ? (
            /* ==================== LOBBY & MATCH CONFIGURATOR ==================== */
            <div className="relative z-10 flex-1 flex flex-col items-center justify-center text-center py-3 px-2 sm:px-4">
              <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-black/45 border border-brass-400/45 text-[11px] font-mono text-brass-300 tracking-wider uppercase mb-2.5">
                <Sparkles className="w-3.5 h-3.5" />
                Single-Use Tactical Cards · 2x Double Down · Live CoinGecko Market
              </div>

              <h2 className="font-display font-extrabold text-3xl sm:text-5xl tracking-wider text-brass-200 drop-shadow-[0_4px_18px_rgba(0,0,0,0.85)]">
                DEAL THE MARKET
              </h2>

              {deckData && (
                <div className="my-4 flex items-center justify-center -space-x-6 sm:-space-x-3">
                  {deckData.cards.slice(0, 3).map((card, i) => (
                    <div
                      key={card.id}
                      style={{
                        transform: `rotate(${(i - 1) * 7}deg) translateY(${i === 1 ? -8 : 6}px)`,
                      }}
                      className="transition-transform hover:scale-105 hover:z-20"
                    >
                      <TokenCard
                        card={card}
                        activeStat={
                          config.statMode === "balanced_volmcap" ? "volMcapPct" : "change24h"
                        }
                        statMode={config.statMode}
                        onInspect={() => setInspectedCard(card)}
                        compact
                      />
                    </div>
                  ))}
                </div>
              )}

              {/* TABLETOP MATCH CONFIGURATOR PLAQUE */}
              <div className="w-full max-w-3xl rounded-2xl border border-brass-500/45 bg-walnut-950/88 backdrop-blur-md p-4 sm:p-5 text-left shadow-xl mb-4 space-y-4">
                {/* Row 0: Market Deck Theme Selector */}
                <div>
                  <div className="text-[10px] font-mono uppercase tracking-widest text-brass-400 mb-2">
                    1. Market Deck Theme (CoinGecko Live Pool)
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {(
                      [
                        {
                          id: "full",
                          title: "Full Market",
                          desc: "Trending + Top-150 Blue-Chips & Long-Tail",
                        },
                        {
                          id: "solana",
                          title: "Solana Ecosystem",
                          desc: "SOL, JUP, RAY, JTO, PYTH & Solana tokens",
                        },
                        {
                          id: "meme",
                          title: "Meme Arena",
                          desc: "High-volatility memecoins (BONK, WIF, PEPE…)",
                        },
                      ] as { id: DeckTheme; title: string; desc: string }[]
                    ).map((t) => (
                      <button
                        key={t.id}
                        onClick={() => setConfig((c) => ({ ...c, deckTheme: t.id }))}
                        className={`text-left px-3 py-2 rounded-lg border transition ${
                          config.deckTheme === t.id
                            ? "bg-brass-400/20 border-brass-300 shadow"
                            : "bg-felt-950/70 border-brass-600/25 hover:border-brass-400/60"
                        }`}
                      >
                        <div className="text-xs font-bold text-brass-200">{t.title}</div>
                        <div className="text-[10px] text-stone-400 leading-snug mt-0.5">{t.desc}</div>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-brass-600/20">
                  {/* Column 1: Match Format */}
                  <div>
                    <div className="text-[10px] font-mono uppercase tracking-widest text-brass-400 mb-2">
                      2. Match Format
                    </div>
                    <div className="grid grid-cols-2 gap-1.5 mb-3">
                      {(["rounds", "sets"] as GameMode[]).map((m) => (
                        <button
                          key={m}
                          onClick={() => setConfig((c) => ({ ...c, gameMode: m }))}
                          className={`py-2 px-3 rounded-lg border text-xs font-semibold transition ${
                            config.gameMode === m
                              ? "brass-plate text-walnut-950 border-brass-200 shadow"
                              : "bg-felt-950/75 text-stone-300 border-brass-600/30 hover:border-brass-400"
                          }`}
                        >
                          {m === "rounds" ? "Rounds Mode" : "Set Mode"}
                        </button>
                      ))}
                    </div>

                    {config.gameMode === "rounds" ? (
                      <div>
                        <div className="flex items-center justify-between text-[11px] font-mono text-stone-300 mb-1.5">
                          <span>Total Rounds (6–30):</span>
                          <span className="text-brass-200 font-bold">{config.targetRounds} Rounds</span>
                        </div>
                        <div className="flex items-center gap-1.5 flex-wrap mb-2">
                          {ROUND_PRESETS.map((n) => (
                            <button
                              key={n}
                              onClick={() => setConfig((c) => ({ ...c, targetRounds: n }))}
                              className={`px-2.5 py-1 rounded-md font-mono text-xs border transition ${
                                config.targetRounds === n
                                  ? "bg-brass-400/30 border-brass-300 text-brass-100 font-bold"
                                  : "bg-black/45 border-stone-700 text-stone-400 hover:border-brass-500"
                              }`}
                            >
                              {n}R
                            </button>
                          ))}
                        </div>
                        <input
                          type="range"
                          min={6}
                          max={30}
                          step={1}
                          value={config.targetRounds}
                          onChange={(e) =>
                            setConfig((c) => ({ ...c, targetRounds: Number(e.target.value) }))
                          }
                          className="w-full accent-amber-400 cursor-pointer"
                        />
                      </div>
                    ) : (
                      <div className="space-y-1.5">
                        <div className="text-[11px] font-mono text-stone-300">
                          Each 6-card deal = 1 Set (Swaps &amp; 2x Chips refresh per Set)
                        </div>
                        <div className="grid grid-cols-2 gap-1.5">
                          {[
                            { val: 2, label: "Best of 3 (First to 2)" },
                            { val: 3, label: "Best of 5 (First to 3)" },
                          ].map((opt) => (
                            <button
                              key={opt.val}
                              onClick={() => setConfig((c) => ({ ...c, setsToWin: opt.val }))}
                              className={`py-2 px-2 rounded-lg border text-[11px] font-mono transition ${
                                config.setsToWin === opt.val
                                  ? "bg-brass-400/30 border-brass-300 text-brass-100 font-bold"
                                  : "bg-black/45 border-stone-700 text-stone-400 hover:border-brass-500"
                              }`}
                            >
                              {opt.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Column 2: Stat Engine Mode */}
                  <div>
                    <div className="text-[10px] font-mono uppercase tracking-widest text-brass-400 mb-2">
                      3. Stat Engine Mode
                    </div>
                    <div className="space-y-1.5">
                      {(
                        [
                          {
                            id: "balanced_volmcap",
                            title: "Vol/MCap Balanced",
                            desc: "24H · 7D · Vol/MCap % · MCap — long-tail tokens can beat giants",
                          },
                          {
                            id: "classic_volume",
                            title: "Classic Market",
                            desc: "24H · 7D · Raw Volume · MCap",
                          },
                          {
                            id: "all_five",
                            title: "5-Stat Blitz",
                            desc: "All 5 stats live on a 5-point compass!",
                          },
                        ] as { id: StatMode; title: string; desc: string }[]
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          onClick={() => setConfig((c) => ({ ...c, statMode: opt.id }))}
                          className={`w-full text-left px-3 py-2 rounded-lg border transition ${
                            config.statMode === opt.id
                              ? "bg-brass-400/20 border-brass-300 shadow"
                              : "bg-felt-950/70 border-brass-600/25 hover:border-brass-400/60"
                          }`}
                        >
                          <div className="text-xs font-bold text-brass-200">{opt.title}</div>
                          <div className="text-[10px] text-stone-400 leading-snug mt-0.5">
                            {opt.desc}
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-3">
                <button
                  onClick={() => startQuickPlay(true)}
                  disabled={loadingDeck || !deckData || onChainBusy}
                  className="px-7 py-3.5 rounded-xl brass-plate text-walnut-950 font-display font-extrabold text-base tracking-widest uppercase shadow-brass-glow hover:brightness-110 active:scale-[0.98] transition disabled:opacity-50"
                >
                  {loadingDeck ? "Dealing Live Market..." : "Play Demo (Local · 1 vs 3 Bots)"}
                </button>
                <button
                  onClick={startOnChainPlay}
                  disabled={loadingDeck || !deckData || !connected || onChainBusy}
                  title={
                    !connected
                      ? "Connect Phantom / Backpack on Devnet to play On-Chain"
                      : !isOnChainProgramConfigured()
                      ? "Deploy Anchor program & set NEXT_PUBLIC_PROGRAM_ID first"
                      : "Create real Match PDA on Solana Devnet + Zero-Popup Session Key"
                  }
                  className={`inline-flex items-center gap-2 px-5 py-3.5 rounded-xl border font-mono text-xs font-bold uppercase tracking-wider transition ${
                    connected && isOnChainProgramConfigured()
                      ? "bg-emerald-500/20 border-emerald-400 text-emerald-200 hover:bg-emerald-500/30 shadow-[0_0_20px_rgba(16,185,129,0.25)]"
                      : "bg-black/45 border-stone-700 text-stone-400 cursor-not-allowed"
                  }`}
                >
                  <Link2 className="w-4 h-4" />
                  {onChainBusy
                    ? "Confirming Devnet Tx..."
                    : connected
                    ? "Play On-Chain (ER + VRF)"
                    : "Connect Wallet · Play On-Chain"}
                </button>
                <button
                  onClick={() => fetchDeck(config.deckTheme, true)}
                  disabled={loadingDeck || onChainBusy}
                  className="inline-flex items-center gap-2 px-4 py-3.5 rounded-xl bg-black/50 border border-brass-500/45 text-brass-200 text-xs font-mono uppercase tracking-wider hover:border-brass-300 transition"
                >
                  <RefreshCw className={`w-4 h-4 ${loadingDeck ? "animate-spin" : ""}`} />
                  Shuffle New Tokens
                </button>
              </div>
              <p className="mt-2.5 text-center text-[11px] font-mono text-brass-200/75 max-w-xl mx-auto">
                {connected
                  ? "Wallet connected on Devnet · Play On-Chain creates a Match PDA, runs zero-popup MagicBlock ER + VRF rounds, and saves wins to Leaderboard."
                  : "Demo plays locally (not saved). Connect a Devnet wallet to create a Match PDA, run gasless MagicBlock ER + VRF rounds, and record Leaderboard wins."}
              </p>
            </div>
          ) : (
            /* ==================== ACTIVE BOARD GAME TABLE ==================== */
            <div className="relative z-10 flex-1 flex flex-col justify-between gap-2.5">
              {/* TOP ROW */}
              <div className="grid grid-cols-1 lg:grid-cols-3 items-start gap-3">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <div className="px-3.5 py-2 rounded-xl bg-walnut-950/90 border border-brass-500/45 shadow">
                    <div className="text-[9px] font-mono uppercase tracking-widest text-stone-400">
                      {isSetMode ? `SET ${game.currentSet} · ROUND` : `DEAL #${game.dealNumber} · ROUND`}
                    </div>
                    <div className="font-display font-bold text-lg text-brass-200 leading-none mt-0.5">
                      {game.round}
                      {!isSetMode && (
                        <span className="text-xs text-stone-500"> / {game.config.targetRounds}</span>
                      )}
                    </div>
                  </div>

                  {game.pot.length > 0 && (
                    <div className="px-3.5 py-2 rounded-xl bg-red-950/85 border border-red-400/70 war-active-ring">
                      <div className="text-[9px] font-mono uppercase tracking-widest text-red-300">
                        ⚔ WAR POT
                      </div>
                      <div className="font-mono font-bold text-base text-amber-200 leading-none mt-0.5 flex items-center gap-1">
                        <Layers className="w-4 h-4" />
                        {game.pot.length} CARDS
                      </div>
                    </div>
                  )}

                  <button
                    onClick={() => startQuickPlay(true)}
                    title="Deal a fresh match with new tokens using current mode"
                    className="px-3 py-2 rounded-xl bg-black/45 border border-brass-600/35 hover:border-brass-300 text-[11px] font-mono text-stone-300 transition"
                  >
                    New Deal
                  </button>
                </div>

                {/* North Bot (DEGEN BOT) */}
                <div className="flex justify-center">
                  <div className="w-full max-w-[280px]">
                    <OpponentRack
                      seatIndex={2}
                      handCount={game.hands[2].length}
                      roundsWon={game.seatStats[2].roundsWon}
                      vaultScore={isSetMode ? game.setVault[2] : game.totalVault[2]}
                      setWins={game.setWins[2]}
                      setsToWin={game.config.setsToWin}
                      isSetMode={!!isSetMode}
                      isContender={game.contenders[2]}
                      swapAvailable={!game.swapUsed[2]}
                      doubleAvailable={!game.doubleUsed[2]}
                      isDoubledNow={game.doubleActive[2]}
                      isWinner={
                        (revealHighlighted && revealOutcome?.winnerSeat === 2) ||
                        game.lastRoundWinner === 2
                      }
                    />
                  </div>
                </div>

                {/* Brass VRF Stat Compass */}
                <div className="flex justify-start lg:justify-end">
                  <StatCompass
                    activeStat={game.stat}
                    statMode={game.config.statMode}
                    vrfSeedHex={game.vrfSeedHex}
                    round={game.round}
                    warActive={game.warDepth > 0 || game.phase === "war"}
                  />
                </div>
              </div>

              {/* MIDDLE ROW */}
              <div className="grid grid-cols-1 lg:grid-cols-[220px_1fr_230px] items-center gap-3 my-0.5">
                <OpponentRack
                  seatIndex={1}
                  handCount={game.hands[1].length}
                  roundsWon={game.seatStats[1].roundsWon}
                  vaultScore={isSetMode ? game.setVault[1] : game.totalVault[1]}
                  setWins={game.setWins[1]}
                  setsToWin={game.config.setsToWin}
                  isSetMode={!!isSetMode}
                  isContender={game.contenders[1]}
                  swapAvailable={!game.swapUsed[1]}
                  doubleAvailable={!game.doubleUsed[1]}
                  isDoubledNow={game.doubleActive[1]}
                  isWinner={
                    (revealHighlighted && revealOutcome?.winnerSeat === 1) ||
                    game.lastRoundWinner === 1
                  }
                />

                {/* CENTRAL ARENA CLASH MAT */}
                <div
                  className={`relative rounded-2xl border p-4 min-h-[272px] flex flex-col items-center justify-center transition-all ${
                    game.warDepth > 0 || game.phase === "war" || (revealHighlighted && revealOutcome?.isWarTrigger)
                      ? "bg-red-950/35 border-red-400/70 war-active-ring"
                      : revealHighlighted && revealOutcome?.winnerSeat !== null
                      ? "bg-amber-950/20 border-brass-300/65 shadow-brass-glow"
                      : game.doubleActive[0]
                      ? "bg-rose-950/25 border-rose-400/60"
                      : "bg-black/28 border-brass-400/30 shadow-inner"
                  }`}
                >
                  <div className="mb-3 flex flex-wrap items-center justify-center gap-2">
                    <span className={`px-2.5 py-1 rounded-full text-[10px] font-mono font-bold uppercase tracking-wider border ${onChainSession ? "bg-emerald-500/20 border-emerald-400/70 text-emerald-200" : "bg-amber-500/15 border-amber-400/50 text-amber-200"}`}>
                      {onChainSession ? "LIVE ON-CHAIN · MAGICBLOCK ER + VRF" : "DEMO MODE · LOCAL ONLY (NOT SAVED)"}
                    </span>
                    <div className="px-3.5 py-1 rounded-full bg-black/65 border border-brass-500/40 text-xs text-brass-200 font-medium text-center">
                      {statusBanner}
                    </div>
                  </div>

                  {game.phase === "intermission" && game.intermission ? (
                    <div className="w-full max-w-2xl flex flex-col items-center gap-3 py-1">
                      <div className="text-center">
                        <div className="font-display text-xl sm:text-2xl font-extrabold text-brass-200 tracking-wider">
                          {game.intermission.title}
                        </div>
                        <div className="text-xs font-mono text-stone-300 mt-0.5">
                          {game.intermission.subtitle}
                        </div>
                      </div>

                      <ScorecardTable
                        game={game}
                        compact
                        highlightSetStats={game.intermission.kind === "set_complete"}
                      />

                      <button
                        onClick={handleContinueIntermission}
                        className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl brass-plate text-walnut-950 font-display font-bold text-sm tracking-widest uppercase shadow-brass-glow hover:brightness-110 active:scale-[0.98] transition"
                      >
                        {game.intermission.kind === "set_complete"
                          ? `Deal Set ${game.currentSet + 1}`
                          : `Deal Hand #${game.dealNumber + 1}`}
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    </div>
                  ) : game.phase === "finished" ? (
                    <div className="w-full max-w-2xl flex flex-col items-center gap-3 py-1">
                      <div className="flex items-center gap-3">
                        <div className="inline-flex items-center justify-center w-11 h-11 rounded-full brass-plate text-walnut-950 shadow-brass-glow">
                          <Crown className="w-6 h-6" />
                        </div>
                        <div>
                          <div className="font-display text-xl sm:text-2xl font-extrabold text-brass-200 tracking-wider">
                            {game.winner === 0
                              ? "YOU CLAIMED THE TABLE!"
                              : `${SEATS[game.winner!].name} WINS THE MATCH`}
                          </div>
                          <div className="text-[11px] font-mono text-stone-300">
                            {justEarnedTrophy
                              ? `MVP Trophy Minted: ${justEarnedTrophy.card.symbol} (${justEarnedTrophy.badgeTier} Tier)`
                              : isSetMode
                              ? `Final Set Score · First to ${game.config.setsToWin} Sets`
                              : `Completed ${game.config.targetRounds} Rounds`}
                          </div>
                        </div>
                      </div>

                      <ScorecardTable game={game} compact />

                      <div className="flex items-center justify-center gap-3 flex-wrap mt-1">
                        <button
                          onClick={() => startQuickPlay(true)}
                          className="px-6 py-2.5 rounded-xl brass-plate text-walnut-950 font-display font-bold text-sm tracking-widest uppercase shadow-brass-glow hover:brightness-110 transition"
                        >
                          Rematch (New Tokens)
                        </button>
                        {onChainSession && (
                          <button
                            onClick={handleRecordOnChainResult}
                            disabled={onChainBusy || onChainRecorded}
                            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-500/20 border border-emerald-400 text-emerald-200 text-xs font-mono uppercase tracking-wider hover:bg-emerald-500/30 transition disabled:opacity-60"
                          >
                            <CheckCircle2 className="w-4 h-4" />
                            {onChainRecorded
                              ? "Recorded on Devnet"
                              : onChainBusy
                              ? "Recording..."
                              : "Record on Devnet Leaderboard"}
                          </button>
                        )}
                        {justEarnedTrophy && (
                          <button
                            onClick={() => setShowTrophies(true)}
                            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-amber-500/20 border border-amber-300/70 text-amber-200 text-xs font-mono uppercase tracking-wider hover:bg-amber-500/30 transition"
                          >
                            <Award className="w-4 h-4" />
                            View MVP Trophy
                          </button>
                        )}
                        <button
                          onClick={() => setGame(null)}
                          className="px-4 py-2.5 rounded-xl bg-walnut-950/90 border border-brass-400/50 text-brass-200 text-xs font-mono uppercase tracking-wider"
                        >
                          Restart &amp; Change Mode
                        </button>
                      </div>
                      {!onChainSession && (
                        <p className="mt-2 text-center text-[11px] font-mono text-amber-200/85">
                          {connected ? "Demo mode (not saved on-chain). Click Restart & Change Mode to play On-Chain and record wins on Devnet." : "Demo mode (not saved on-chain). Connect a Devnet wallet & play On-Chain to save wins to your PlayerProfile PDA."}
                        </p>
                      )}
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 items-center justify-items-center w-full pt-2">
                      {[0, 1, 2, 3].map((seat) => {
                        const committedIdx = game.table[seat];
                        const isActiveSeat = game.contenders[seat];

                        const isWinningCard =
                          game.phase === "revealing" &&
                          revealHighlighted &&
                          revealOutcome?.winnerSeat === seat;

                        const isTiedWarCard =
                          game.phase === "revealing" &&
                          revealHighlighted &&
                          !!revealOutcome?.isWarTrigger &&
                          revealOutcome.tiedSeats.includes(seat);

                        const isDimmedCard =
                          game.phase === "revealing" &&
                          revealHighlighted &&
                          committedIdx !== null &&
                          !isWinningCard &&
                          !isTiedWarCard;

                        return (
                          <div key={seat} className="flex flex-col items-center gap-1.5">
                            <span
                              className={`text-[9px] font-mono uppercase tracking-widest transition inline-flex items-center gap-1 ${
                                isWinningCard
                                  ? "text-brass-200 font-bold"
                                  : isTiedWarCard
                                  ? "text-red-300 font-bold"
                                  : "text-stone-400"
                              }`}
                            >
                              {SEATS[seat].name}
                              {game.doubleActive[seat] && (
                                <span className="px-1 py-0.2 rounded bg-rose-600 text-white text-[8px] font-bold">
                                  2x
                                </span>
                              )}
                            </span>
                            {committedIdx !== null ? (
                              <TokenCard
                                card={game.deck[committedIdx]}
                                activeStat={game.stat}
                                statMode={game.config.statMode}
                                faceDown={game.phase === "revealing" && !revealFlipped}
                                isWinner={isWinningCard}
                                isTiedWar={isTiedWarCard}
                                isDimmed={isDimmedCard}
                                winBadgeText={
                                  isWinningCard && revealOutcome
                                    ? revealOutcome.winnerDoubled
                                      ? `2x WIN · +${revealOutcome.effectiveWinnerPoints}`
                                      : `WINNER · +${revealOutcome.effectiveWinnerPoints}`
                                    : undefined
                                }
                                onInspect={() => setInspectedCard(game.deck[committedIdx])}
                                compact
                              />
                            ) : (
                              <div
                                className={`w-[138px] ${
                                  game.config.statMode === "all_five" ? "h-[222px]" : "h-[202px]"
                                } rounded-[14px] border-2 border-dashed flex flex-col items-center justify-center text-center px-3 transition ${
                                  isActiveSeat
                                    ? "border-brass-400/40 bg-felt-950/45 text-brass-300/60"
                                    : "border-stone-800/60 bg-black/20 text-stone-600"
                                }`}
                              >
                                <span className="font-display text-[10px] tracking-widest uppercase">
                                  {isActiveSeat
                                    ? seat === 0
                                      ? "PLAY CARD"
                                      : "READY"
                                    : "WAITING"}
                                </span>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* East Bot (QUANT BOT) + Ledger */}
                <div className="flex flex-col gap-2.5">
                  <OpponentRack
                    seatIndex={3}
                    handCount={game.hands[3].length}
                    roundsWon={game.seatStats[3].roundsWon}
                    vaultScore={isSetMode ? game.setVault[3] : game.totalVault[3]}
                    setWins={game.setWins[3]}
                    setsToWin={game.config.setsToWin}
                    isSetMode={!!isSetMode}
                    isContender={game.contenders[3]}
                    swapAvailable={!game.swapUsed[3]}
                    doubleAvailable={!game.doubleUsed[3]}
                    isDoubledNow={game.doubleActive[3]}
                    isWinner={
                      (revealHighlighted && revealOutcome?.winnerSeat === 3) ||
                      game.lastRoundWinner === 3
                    }
                  />

                  <div className="rounded-xl border border-brass-600/30 bg-black/45 p-2.5 max-h-[156px] overflow-y-auto table-scroll">
                    <div className="text-[9px] font-mono uppercase tracking-widest text-brass-400/80 mb-1.5">
                      CLASH LEDGER
                    </div>
                    {game.logs.length === 0 ? (
                      <div className="text-[10px] text-stone-500 italic">No rounds resolved yet.</div>
                    ) : (
                      <div className="space-y-1 pr-1">
                        {game.logs.map((entry, idx) => (
                          <div
                            key={`${entry.round}-${idx}`}
                            className={`flex items-center justify-between text-[10px] font-mono border-b border-stone-800/60 pb-1 last:border-0 ${
                              entry.setAwarded ? "text-amber-300 font-bold" : ""
                            }`}
                          >
                            <span className="text-stone-400 truncate max-w-[125px]">
                              {entry.setAwarded ? "★ " : `R${entry.round} `}
                              <strong
                                className={
                                  entry.setAwarded
                                    ? "text-amber-300"
                                    : entry.winnerSeat === 0
                                    ? "text-brass-300"
                                    : "text-stone-200"
                                }
                              >
                                {entry.winnerName}
                              </strong>
                            </span>
                            <span className="text-emerald-400 truncate max-w-[78px]">
                              {entry.wasDoubled ? "2x " : ""}
                              {entry.winningSymbol}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* LIVE ROUND STANDINGS STRIP */}
              {game.phase !== "intermission" && game.phase !== "finished" && (
                <LiveRoundStatsBar
                  game={game}
                  onOpenFullStats={() => setShowStatsModal(true)}
                />
              )}

              {/* BOTTOM ROW: Human Vault + 2x Double Down Chip + Brass Swap + Hand */}
              <div className="pt-2 border-t border-brass-400/20">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <span className="font-display text-sm font-bold tracking-wider text-brass-200">
                      YOUR HAND ({game.hands[0].length} HELD)
                    </span>
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-walnut-950/90 border border-brass-500/45 font-mono text-xs text-brass-200">
                      <Vault className="w-3.5 h-3.5 text-brass-300" />
                      {isSetMode
                        ? `Set Vault: ${game.setVault[0]} (Total: ${game.totalVault[0]})`
                        : `Vault: ${game.totalVault[0]} · Won: ${game.seatStats[0].roundsWon}`}
                    </span>
                    {isSetMode && (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-black/50 border border-brass-500/35 font-mono text-xs text-amber-300">
                        <Trophy className="w-3.5 h-3.5" />
                        Sets: {game.setWins[0]}/{game.config.setsToWin}
                      </span>
                    )}
                    {canHumanPlay && (
                      <span className="text-[11px] font-mono text-emerald-300 animate-pulse">
                        ● Click card to play · (i) to inspect
                      </span>
                    )}
                  </div>

                  {/* Physical Casino Action Chips: 2x Double Down + Brass Swap */}
                  <div className="flex items-center gap-2 flex-wrap">
                    <button
                      onClick={handleToggleDouble}
                      disabled={!canDouble}
                      title="Win this round for 2x Vault points, or lose -1 Vault penalty"
                      className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border font-mono text-xs font-bold uppercase tracking-wider transition ${
                        game.doubleActive[0]
                          ? "bg-gradient-to-r from-rose-600 to-amber-500 text-white border-yellow-200 shadow-[0_0_20px_rgba(244,63,94,0.75)] scale-105"
                          : canDouble
                          ? "bg-rose-950/80 text-rose-200 border-rose-400/70 hover:bg-rose-900/90 hover:border-rose-300 active:scale-95"
                          : "bg-stone-900/80 text-stone-500 border-stone-700 cursor-not-allowed"
                      }`}
                    >
                      <Coins className="w-3.5 h-3.5" />
                      {game.doubleUsed[0]
                        ? "2x Spent"
                        : game.doubleActive[0]
                        ? "2x Armed!"
                        : "2x Double Down"}
                    </button>

                    <button
                      onClick={handleSwap}
                      disabled={!canSwap}
                      className={`inline-flex items-center gap-2 px-4 py-1.5 rounded-full border font-mono text-xs font-bold uppercase tracking-wider transition ${
                        canSwap
                          ? "brass-plate text-walnut-950 border-brass-200 shadow-brass-glow hover:brightness-110 active:scale-95"
                          : "bg-stone-900/80 text-stone-500 border-stone-700 cursor-not-allowed"
                      }`}
                    >
                      <Repeat2 className="w-3.5 h-3.5" />
                      {game.swapUsed[0] ? "Swap Spent" : "Brass Swap (1x)"}
                    </button>
                  </div>
                </div>

                {/* Interactive Hand Fan */}
                <div className="flex items-end justify-center gap-2 sm:gap-3 overflow-x-auto table-scroll pb-2 pt-3 px-2">
                  {game.hands[0].map((cardIdx, handIdx) => {
                    const card = game.deck[cardIdx];
                    const mid = (game.hands[0].length - 1) / 2;
                    const offset = handIdx - mid;
                    const tilt = Math.max(-7, Math.min(7, offset * 1.6));
                    return (
                      <div
                        key={`${card.id}-${handIdx}`}
                        style={{ transform: `rotate(${tilt}deg)` }}
                        className="flex-shrink-0 transition-transform duration-200 hover:rotate-0"
                      >
                        <TokenCard
                          card={card}
                          activeStat={game.stat}
                          statMode={game.config.statMode}
                          selectable={canHumanPlay}
                          onHover={() => sfx.playCardHover()}
                          onInspect={() => setInspectedCard(card)}
                          onClick={() => handlePlayCard(handIdx)}
                        />
                      </div>
                    );
                  })}
                  {game.hands[0].length === 0 && (
                    <div className="py-7 text-xs font-mono text-stone-400">
                      All 6 cards played this deal.
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </main>

      {/* Modals */}
      {showRules && <RulesModal onClose={() => setShowRules(false)} />}
      {showLeaderboard && (
        <LeaderboardModal
          entries={leaderboardEntries}
          onClose={() => setShowLeaderboard(false)}
        />
      )}
      {showStatsModal && game && (
        <MatchStatsModal game={game} onClose={() => setShowStatsModal(false)} />
      )}
      {showTrophies && (
        <TrophyVaultModal
          trophies={trophies}
          onInspectCard={(card) => setInspectedCard(card)}
          onClose={() => setShowTrophies(false)}
        />
      )}
      {showTelemetry && game && (
        <ChainTelemetryModal
          events={game.telemetry}
          matchId={game.matchId}
          vrfSeedHex={game.vrfSeedHex}
          walletConnected={connected}
          isLiveOnChainMode={!!onChainSession}
          matchPdaStr={onChainSession?.matchPda.toBase58() ?? null}
          onClose={() => setShowTelemetry(false)}
        />
      )}
      {inspectedCard && (
        <TokenInspectorModal
          card={inspectedCard}
          onClose={() => setInspectedCard(null)}
        />
      )}
    </div>
  );
}
