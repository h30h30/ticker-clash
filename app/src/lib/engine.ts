import {
  ChainTelemetryEvent,
  DeckTheme,
  GameState,
  IntermissionSummary,
  MatchConfig,
  RevealOutcome,
  RoundLogEntry,
  SeatInfo,
  SeatStats,
  StatKey,
  StatMode,
  TokenCardData,
  TrophyCard,
} from "./types";

export const SEATS: SeatInfo[] = [
  {
    seat: 0,
    name: "YOU",
    title: "Market Tactician",
    personality: "Player",
    isBot: false,
    avatarColor: "#d9b355",
  },
  {
    seat: 1,
    name: "WHALE BOT",
    title: "West · Patient Strategist",
    personality: "Saves top MCap cards for big pots & late rounds",
    isBot: true,
    avatarColor: "#38bdf8",
  },
  {
    seat: 2,
    name: "DEGEN BOT",
    title: "North · 2x Risk-Taker",
    personality: "Aggressive momentum plays & bold 2x Double Downs",
    isBot: true,
    avatarColor: "#c084fc",
  },
  {
    seat: 3,
    name: "QUANT BOT",
    title: "East · Tactical Swapper",
    personality: "Uses Brass Swap if its hand is weak on the active stat",
    isBot: true,
    avatarColor: "#34d399",
  },
];

export interface StatMeta {
  key: StatKey;
  label: string;
  shortLabel: string;
  dialCode: string;
}

export const ALL_STATS_META: Record<StatKey, StatMeta> = {
  change24h: { key: "change24h", label: "24H CHANGE", shortLabel: "24H", dialCode: "24" },
  change7d: { key: "change7d", label: "7D CHANGE", shortLabel: "7D", dialCode: "7D" },
  volMcapPct: { key: "volMcapPct", label: "VOL / MCAP %", shortLabel: "VOL/MC", dialCode: "VM" },
  volumeUsd: { key: "volumeUsd", label: "24H VOLUME", shortLabel: "VOL", dialCode: "VL" },
  marketCapUsd: { key: "marketCapUsd", label: "MARKET CAP", shortLabel: "MCAP", dialCode: "MC" },
};

export const STAT_MODE_LABELS: Record<StatMode, string> = {
  balanced_volmcap: "Vol/MCap Balanced",
  classic_volume: "Classic Market",
  all_five: "5-Stat Blitz",
};

export const DECK_THEME_LABELS: Record<DeckTheme, string> = {
  full: "Full Market",
  solana: "Solana Ecosystem",
  meme: "Meme Arena",
};

export function getStatPool(mode: StatMode): StatMeta[] {
  if (mode === "balanced_volmcap") {
    return [
      ALL_STATS_META.change24h,
      ALL_STATS_META.change7d,
      ALL_STATS_META.volMcapPct,
      ALL_STATS_META.marketCapUsd,
    ];
  }
  if (mode === "classic_volume") {
    return [
      ALL_STATS_META.change24h,
      ALL_STATS_META.change7d,
      ALL_STATS_META.volumeUsd,
      ALL_STATS_META.marketCapUsd,
    ];
  }
  return [
    ALL_STATS_META.change24h,
    ALL_STATS_META.change7d,
    ALL_STATS_META.volMcapPct,
    ALL_STATS_META.volumeUsd,
    ALL_STATS_META.marketCapUsd,
  ];
}

function emptySeatStats(): SeatStats {
  return {
    roundsWon: 0,
    setRoundsWon: 0,
    warsWon: 0,
    cardsCaptured: 0,
    setCardsCaptured: 0,
    doubleWins: 0,
    doubleLosses: 0,
    net24hPct: 0,
    setNet24hPct: 0,
    bestCardIndex: null,
    bestCardSymbol: null,
    bestCardStatLabel: null,
    bestCardValue: null,
    bestPotWon: 0,
    winStreak: 0,
    bestStreak: 0,
  };
}

function hashStep(seedHex: string, counter: number): number {
  let h = 2166136261 ^ counter;
  for (let i = 0; i < seedHex.length; i++) {
    h ^= seedHex.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function makeShortTxHash(seedHex: string, counter: number): string {
  const a = hashStep(seedHex, counter + 101).toString(16).padStart(8, "0");
  const b = hashStep(seedHex, counter + 211).toString(16).padStart(8, "0");
  return `${a}${b}`;
}

function makeTelemetry(
  seedHex: string,
  counter: number,
  instruction: ChainTelemetryEvent["instruction"],
  round: number,
  layer: ChainTelemetryEvent["layer"],
  detail: string
): ChainTelemetryEvent {
  const latencyBase =
    layer === "MagicBlock ER" ? 28 : layer === "MagicBlock VRF" ? 64 : 410;
  const jitter = hashStep(seedHex, counter + 77) % (layer === "MagicBlock ER" ? 22 : 55);
  return {
    id: `${instruction}-${round}-${counter}`,
    instruction,
    round,
    layer,
    latencyMs: latencyBase + jitter,
    feeSol: layer === "Solana Devnet L1" ? "0.000005 SOL" : "0 SOL",
    hash: makeShortTxHash(seedHex, counter),
    detail,
    timestamp: new Date().toLocaleTimeString([], { hour12: false, hour: "2-digit", minute: "2-digit", second: "2-digit" }),
  };
}

export function generateVrfSeedHex(): string {
  const bytes = new Uint8Array(32);
  if (typeof crypto !== "undefined" && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < 32; i++) bytes[i] = Math.floor(Math.random() * 256);
  }
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export function getStatValue(card: TokenCardData, stat: StatKey): number {
  switch (stat) {
    case "change24h":
      return Math.round(card.change24h * 100);
    case "change7d":
      return Math.round(card.change7d * 100);
    case "volumeUsd":
      return Math.round(card.volumeUsd);
    case "marketCapUsd":
      return Math.round(card.marketCapUsd);
    case "volMcapPct":
      return Math.round((card.volumeUsd / Math.max(1, card.marketCapUsd)) * 10_000);
  }
}

export function formatStatValue(card: TokenCardData, stat: StatKey): string {
  switch (stat) {
    case "change24h":
      return `${card.change24h >= 0 ? "+" : ""}${card.change24h.toFixed(1)}%`;
    case "change7d":
      return `${card.change7d >= 0 ? "+" : ""}${card.change7d.toFixed(1)}%`;
    case "volumeUsd":
      return formatCompactUsd(card.volumeUsd);
    case "marketCapUsd":
      return formatCompactUsd(card.marketCapUsd);
    case "volMcapPct": {
      const pct = card.marketCapUsd > 0 ? (card.volumeUsd / card.marketCapUsd) * 100 : card.volMcapPct;
      return `${pct.toFixed(1)}%`;
    }
  }
}

export function formatCompactUsd(val: number): string {
  if (val >= 1e12) return `$${(val / 1e12).toFixed(2)}T`;
  if (val >= 1e9) return `$${(val / 1e9).toFixed(2)}B`;
  if (val >= 1e6) return `$${(val / 1e6).toFixed(1)}M`;
  if (val >= 1e3) return `$${(val / 1e3).toFixed(0)}K`;
  return `$${val.toFixed(0)}`;
}

export function formatTokenPrice(price?: number): string {
  if (price === undefined || price === null) return "—";
  if (price >= 1000) return `$${price.toLocaleString("en-US", { maximumFractionDigits: 2 })}`;
  if (price >= 1) return `$${price.toFixed(2)}`;
  if (price >= 0.01) return `$${price.toFixed(4)}`;
  return `$${price.toFixed(6)}`;
}

function dealFreshHands(seedHex: string, startCounter: number): { hands: number[][]; nextCounter: number } {
  let rng = startCounter;
  const order = Array.from({ length: 24 }, (_, i) => i);
  for (let i = 23; i > 0; i--) {
    const j = hashStep(seedHex, rng++) % (i + 1);
    [order[i], order[j]] = [order[j], order[i]];
  }
  return {
    hands: [
      order.slice(0, 6),
      order.slice(6, 12),
      order.slice(12, 18),
      order.slice(18, 24),
    ],
    nextCounter: rng,
  };
}

export function createInitialMatch(deck: TokenCardData[], config: MatchConfig): GameState {
  const seedHex = generateVrfSeedHex();
  const { hands, nextCounter } = dealFreshHands(seedHex, 0);
  let rng = nextCounter;
  const pool = getStatPool(config.statMode);
  const firstStat = pool[hashStep(seedHex, rng++) % pool.length].key;
  const matchId = Math.floor(Date.now() / 1000);

  const initialTelemetry: ChainTelemetryEvent[] = [
    makeTelemetry(seedHex, rng + 2, "vrf_roll", 1, "MagicBlock VRF", `Dealt 24 cards & rolled ${ALL_STATS_META[firstStat].label}`),
    makeTelemetry(seedHex, rng + 1, "delegate_er", 1, "MagicBlock ER", `Match #${matchId} delegated to zero-fee Ephemeral Rollup`),
    makeTelemetry(seedHex, rng, "create_match", 1, "Solana Devnet L1", `Snapshotted 24 ${DECK_THEME_LABELS[config.deckTheme]} tokens`),
  ];

  return {
    matchId,
    config,
    phase: "selecting",
    deck: deck.slice(0, 24),
    hands,
    table: [null, null, null, null],
    pot: [],
    setVault: [0, 0, 0, 0],
    totalVault: [0, 0, 0, 0],
    set24hSum: [0, 0, 0, 0],
    total24hSum: [0, 0, 0, 0],
    setWins: [0, 0, 0, 0],
    seatStats: [emptySeatStats(), emptySeatStats(), emptySeatStats(), emptySeatStats()],
    currentSet: 1,
    dealNumber: 1,
    contenders: [true, true, true, true],
    warDepth: 0,
    round: 1,
    stat: firstStat,
    swapUsed: [false, false, false, false],
    doubleUsed: [false, false, false, false],
    doubleActive: [false, false, false, false],
    botActionNote: null,
    lastRoundWinner: null,
    lastWinningCard: null,
    lastSetBanner: null,
    intermission: null,
    winner: null,
    vrfSeedHex: seedHex,
    rngCounter: rng + 3,
    telemetry: initialTelemetry,
    logs: [],
  };
}

/**
 * Distinct Bot AI Personalities:
 * - Seat 1 (WHALE BOT): Patient Strategist — preserves its #1 card in early rounds unless stat is MarketCap or it's War.
 * - Seat 2 (DEGEN BOT): Aggressive Risk-Taker — plays max card immediately and may drop 2x Double Down when holding a top-tier card.
 * - Seat 3 (QUANT BOT): Tactical Arbitrageur — evaluates deck-wide percentile of its hand; if weak, plays its worst card (sandbagging) to save aces.
 */
export function pickBotCardIndex(state: GameState, seat: number): number {
  const hand = state.hands[seat];
  if (hand.length <= 1) return 0;

  const scored = hand
    .map((cardIdx, handIdx) => ({
      handIdx,
      cardIdx,
      val: getStatValue(state.deck[cardIdx], state.stat),
    }))
    .sort((a, b) => b.val - a.val);

  // Deck-wide median for current stat
  const deckVals = state.deck.map((c) => getStatValue(c, state.stat)).sort((a, b) => a - b);
  const deckTop25 = deckVals[Math.floor(deckVals.length * 0.75)];
  const deckMedian = deckVals[Math.floor(deckVals.length * 0.5)];

  // Seat 1: WHALE BOT — patient early, ruthless on MarketCap or War or late deal
  if (seat === 1) {
    const isEarlyDeal = hand.length >= 5;
    if (state.warDepth === 0 && isEarlyDeal && state.stat !== "marketCapUsd") {
      // If its #1 card is strong enough to save or if it has a solid #2 card, play #2
      if (scored[0].val >= deckTop25 && scored.length >= 2) {
        return scored[1].handIdx;
      }
    }
    return scored[0].handIdx;
  }

  // Seat 2: DEGEN BOT — always goes full-send with its best card
  if (seat === 2) {
    return scored[0].handIdx;
  }

  // Seat 3: QUANT BOT — if even its best card is below deck median and not in War, dump its weakest card to preserve higher-upside cards
  if (seat === 3 && state.warDepth === 0 && scored[0].val < deckMedian && hand.length >= 3) {
    return scored[scored.length - 1].handIdx;
  }

  return scored[0].handIdx;
}

export function toggleHumanDoubleDown(state: GameState): GameState {
  if (
    state.phase !== "selecting" ||
    state.warDepth > 0 ||
    state.doubleUsed[0] ||
    !state.contenders[0]
  ) {
    return state;
  }
  const doubleActive = [...state.doubleActive];
  doubleActive[0] = !doubleActive[0];
  return {
    ...state,
    doubleActive,
  };
}

export function applySwap(state: GameState, seat: number): GameState {
  if (
    state.swapUsed[seat] ||
    state.warDepth > 0 ||
    state.table.some((c) => c !== null) ||
    !state.contenders[seat]
  ) {
    return state;
  }
  let rng = state.rngCounter;
  const pool = getStatPool(state.config.statMode);
  const curIdx = pool.findIndex((s) => s.key === state.stat);
  const r = hashStep(state.vrfSeedHex, rng++) % (pool.length - 1);
  const nextStat = pool[(curIdx + 1 + r) % pool.length].key;
  const swapUsed = [...state.swapUsed];
  swapUsed[seat] = true;

  const ev = makeTelemetry(
    state.vrfSeedHex,
    rng,
    "use_swap",
    state.round,
    "MagicBlock VRF",
    `${SEATS[seat].name} swapped stat → ${ALL_STATS_META[nextStat].label}`
  );

  return {
    ...state,
    stat: nextStat,
    swapUsed,
    rngCounter: rng + 1,
    lastSetBanner: null,
    telemetry: [ev, ...state.telemetry].slice(0, 24),
  };
}

/**
 * Commit human card + execute bot personalities (Quant Bot tactical swap, Degen Bot 2x raise, Whale Bot patience).
 */
export function commitHumanAndBots(state: GameState, humanHandIndex: number | null): GameState {
  let working = {
    ...state,
    hands: state.hands.map((h) => [...h]),
    table: [...state.table],
    doubleUsed: [...state.doubleUsed],
    doubleActive: [...state.doubleActive],
    telemetry: [...state.telemetry],
  };

  let botNote: string | null = null;

  // Lock human 2x chip if toggled ON before playing
  if (working.contenders[0] && humanHandIndex !== null) {
    const [card] = working.hands[0].splice(humanHandIndex, 1);
    working.table[0] = card;
    if (working.doubleActive[0]) {
      working.doubleUsed[0] = true;
      working.telemetry = [
        makeTelemetry(
          working.vrfSeedHex,
          working.rngCounter++,
          "double_down",
          working.round,
          "MagicBlock ER",
          `YOU raised 2x Double Down with ${working.deck[card].symbol}`
        ),
        ...working.telemetry,
      ].slice(0, 24);
    } else {
      working.telemetry = [
        makeTelemetry(
          working.vrfSeedHex,
          working.rngCounter++,
          "play_card",
          working.round,
          "MagicBlock ER",
          `YOU committed ${working.deck[card].symbol} (0 fee)`
        ),
        ...working.telemetry,
      ].slice(0, 24);
    }
  }

  // Deck top-15% threshold for Degen Bot 2x Double Down decision
  const deckVals = working.deck.map((c) => getStatValue(c, working.stat)).sort((a, b) => a - b);
  const eliteThreshold = deckVals[Math.floor(deckVals.length * 0.85)];

  // Bots commit with their unique personalities
  for (let s = 1; s < 4; s++) {
    if (working.contenders[s] && working.table[s] === null && working.hands[s].length > 0) {
      const idx = pickBotCardIndex(working, s);
      const [card] = working.hands[s].splice(idx, 1);
      working.table[s] = card;

      // Degen Bot (Seat 2) boldly drops its 2x chip when holding a top-15% card in a non-War round
      if (
        s === 2 &&
        working.warDepth === 0 &&
        !working.doubleUsed[2] &&
        getStatValue(working.deck[card], working.stat) >= eliteThreshold
      ) {
        working.doubleUsed[2] = true;
        working.doubleActive[2] = true;
        botNote = "DEGEN BOT slammed a 2x Double Down chip!";
      }
    }
  }

  return {
    ...working,
    phase: "revealing",
    botActionNote: botNote,
    lastSetBanner: null,
  };
}

/**
 * Optional start-of-round Quant Bot tactical check:
 * If Quant Bot has a very weak hand on the rolled stat and still holds its Swap, it may re-roll once!
 */
export function maybeQuantBotTacticalSwap(state: GameState): GameState {
  if (
    state.phase !== "selecting" ||
    state.warDepth > 0 ||
    state.swapUsed[3] ||
    !state.contenders[3] ||
    state.hands[3].length < 3 ||
    state.round < 2
  ) {
    return state;
  }
  const deckVals = state.deck.map((c) => getStatValue(c, state.stat)).sort((a, b) => a - b);
  const weakThreshold = deckVals[Math.floor(deckVals.length * 0.32)];
  const bestQuant = Math.max(
    ...state.hands[3].map((idx) => getStatValue(state.deck[idx], state.stat))
  );
  if (bestQuant <= weakThreshold) {
    const swapped = applySwap(state, 3);
    return {
      ...swapped,
      botActionNote: `QUANT BOT spent Brass Swap → ${ALL_STATS_META[swapped.stat].label}!`,
    };
  }
  return state;
}

export function evaluateRevealedTable(state: GameState): RevealOutcome {
  const vals: number[] = [-Infinity, -Infinity, -Infinity, -Infinity];
  let best = -Infinity;
  let tableCount = 0;

  for (let s = 0; s < 4; s++) {
    if (state.contenders[s] && state.table[s] !== null) {
      vals[s] = getStatValue(state.deck[state.table[s]!], state.stat);
      tableCount++;
      if (vals[s] > best) best = vals[s];
    }
  }

  const tiedSeats = [0, 1, 2, 3].filter((s) => state.contenders[s] && vals[s] === best);
  const potSize = state.pot.length + tableCount;
  const sampleCard =
    tiedSeats.length > 0 && state.table[tiedSeats[0]] !== null
      ? state.deck[state.table[tiedSeats[0]]!]
      : null;
  const winningValue = sampleCard ? formatStatValue(sampleCard, state.stat) : "";
  const winningSymbol = sampleCard ? sampleCard.symbol : "";

  const finishOutcome = (wSeat: number): RevealOutcome => {
    const winnerDoubled = state.doubleActive[wSeat];
    return {
      winnerSeat: wSeat,
      tiedSeats,
      isWarTrigger: false,
      winningValue,
      winningSymbol,
      potSize,
      effectiveWinnerPoints: winnerDoubled ? potSize * 2 : potSize,
      winnerDoubled,
    };
  };

  if (tiedSeats.length === 1) {
    return finishOutcome(tiedSeats[0]);
  }

  if (state.warDepth === 0) {
    const eligible = tiedSeats.filter((s) => state.hands[s].length > 0);
    if (eligible.length >= 2) {
      return {
        winnerSeat: null,
        tiedSeats,
        isWarTrigger: true,
        winningValue,
        winningSymbol,
        potSize,
        effectiveWinnerPoints: potSize,
        winnerDoubled: false,
      };
    }
    if (eligible.length === 1) {
      return finishOutcome(eligible[0]);
    }
  }

  const pickIdx = hashStep(state.vrfSeedHex, state.rngCounter) % Math.max(1, tiedSeats.length);
  return finishOutcome(tiedSeats[pickIdx] ?? 0);
}

function findLeader(vaults: number[], tieSums: number[]): number {
  let leader = 0;
  let bestV = -1;
  let bestSum = -Infinity;
  for (let s = 0; s < 4; s++) {
    if (vaults[s] > bestV || (vaults[s] === bestV && tieSums[s] > bestSum)) {
      bestV = vaults[s];
      bestSum = tieSums[s];
      leader = s;
    }
  }
  return leader;
}

export function resolveRevealedRound(state: GameState): GameState {
  let rng = state.rngCounter;
  const nextRand = (n: number) => hashStep(state.vrfSeedHex, rng++) % n;
  const pool = getStatPool(state.config.statMode);

  const pot = [...state.pot];
  const vals: number[] = [-Infinity, -Infinity, -Infinity, -Infinity];
  let best = -Infinity;

  for (let s = 0; s < 4; s++) {
    if (state.contenders[s] && state.table[s] !== null) {
      const cardIdx = state.table[s]!;
      vals[s] = getStatValue(state.deck[cardIdx], state.stat);
      pot.push(cardIdx);
      if (vals[s] > best) best = vals[s];
    }
  }

  const tied = [0, 1, 2, 3].map((s) => state.contenders[s] && vals[s] === best);
  const tiedSeats = tied.map((t, i) => (t ? i : -1)).filter((i) => i !== -1);

  let winnerSeat: number | null = null;
  const wasWar = state.warDepth > 0;

  if (tiedSeats.length === 1) {
    winnerSeat = tiedSeats[0];
  } else if (state.warDepth === 0) {
    const nextContenders = [0, 1, 2, 3].map((s) => tied[s] && state.hands[s].length > 0);
    const eligible = nextContenders.filter(Boolean).length;
    if (eligible >= 2) {
      const warLog: RoundLogEntry = {
        round: state.round,
        setNumber: state.currentSet,
        stat: state.stat,
        winnerSeat: null,
        winnerName: "TIE — WAR!",
        winningSymbol: `${pot.length} IN POT`,
        winningValue: formatStatValue(state.deck[state.table[tiedSeats[0]]!], state.stat),
        cardsWon: 0,
        wasWar: true,
      };
      const warTel = makeTelemetry(
        state.vrfSeedHex,
        rng,
        "resolve_round",
        state.round,
        "MagicBlock ER",
        `Tie detected → WAR Pot (${pot.length} cards)`
      );
      return {
        ...state,
        table: [null, null, null, null],
        pot,
        contenders: nextContenders,
        warDepth: 1,
        phase: "war",
        lastRoundWinner: null,
        lastWinningCard: null,
        botActionNote: null,
        rngCounter: rng + 1,
        telemetry: [warTel, ...state.telemetry].slice(0, 24),
        logs: [warLog, ...state.logs].slice(0, 40),
      };
    }
    winnerSeat =
      eligible === 1
        ? nextContenders.findIndex(Boolean)
        : tiedSeats[nextRand(tiedSeats.length)];
  } else {
    winnerSeat = tiedSeats[nextRand(tiedSeats.length)];
  }

  const winningCardIdx = state.table[winnerSeat]!;
  const winningCard = state.deck[winningCardIdx];
  const winnerDoubled = state.doubleActive[winnerSeat];
  const basePotCount = pot.length;
  const pointsAwarded = winnerDoubled ? basePotCount * 2 : basePotCount;

  const pot24hBps = pot.reduce(
    (acc, idx) => acc + Math.round(state.deck[idx].change24h * 100),
    0
  );
  const pot24hPct = pot.reduce((acc, idx) => acc + state.deck[idx].change24h, 0);

  const setVault = [...state.setVault];
  const totalVault = [...state.totalVault];
  const set24hSum = [...state.set24hSum];
  const total24hSum = [...state.total24hSum];
  const setWins = [...state.setWins];

  // Award points to winner & apply -1 penalty to any losing seat that risked 2x Double Down
  setVault[winnerSeat] += pointsAwarded;
  totalVault[winnerSeat] += pointsAwarded;
  set24hSum[winnerSeat] += pot24hBps;
  total24hSum[winnerSeat] += pot24hBps;

  for (let s = 0; s < 4; s++) {
    if (s !== winnerSeat && state.doubleActive[s]) {
      setVault[s] = Math.max(0, setVault[s] - 1);
      totalVault[s] = Math.max(0, totalVault[s] - 1);
    }
  }

  const seatStats: SeatStats[] = state.seatStats.map((st, s) => {
    if (s === winnerSeat) {
      const nextStreak = st.winStreak + 1;
      const shouldUpdateBest =
        st.bestCardSymbol === null || pointsAwarded >= st.bestPotWon;
      return {
        ...st,
        roundsWon: st.roundsWon + 1,
        setRoundsWon: st.setRoundsWon + 1,
        warsWon: st.warsWon + (wasWar ? 1 : 0),
        cardsCaptured: st.cardsCaptured + pointsAwarded,
        setCardsCaptured: st.setCardsCaptured + pointsAwarded,
        doubleWins: st.doubleWins + (winnerDoubled ? 1 : 0),
        net24hPct: Number((st.net24hPct + pot24hPct).toFixed(1)),
        setNet24hPct: Number((st.setNet24hPct + pot24hPct).toFixed(1)),
        bestCardIndex: shouldUpdateBest ? winningCardIdx : st.bestCardIndex,
        bestCardSymbol: shouldUpdateBest ? winningCard.symbol : st.bestCardSymbol,
        bestCardStatLabel: shouldUpdateBest
          ? ALL_STATS_META[state.stat].shortLabel
          : st.bestCardStatLabel,
        bestCardValue: shouldUpdateBest
          ? formatStatValue(winningCard, state.stat)
          : st.bestCardValue,
        bestPotWon: Math.max(st.bestPotWon, pointsAwarded),
        winStreak: nextStreak,
        bestStreak: Math.max(st.bestStreak, nextStreak),
      };
    }
    const lostDouble = state.doubleActive[s];
    return {
      ...st,
      doubleLosses: st.doubleLosses + (lostDouble ? 1 : 0),
      cardsCaptured: lostDouble ? Math.max(0, st.cardsCaptured - 1) : st.cardsCaptured,
      setCardsCaptured: lostDouble ? Math.max(0, st.setCardsCaptured - 1) : st.setCardsCaptured,
      winStreak: state.contenders[s] ? 0 : st.winStreak,
    };
  });

  const resolveTel = makeTelemetry(
    state.vrfSeedHex,
    rng++,
    "resolve_round",
    state.round,
    "MagicBlock ER",
    `${SEATS[winnerSeat].name} won +${pointsAwarded}${winnerDoubled ? " (2x!)" : ""} with ${winningCard.symbol}`
  );

  let telemetry = [resolveTel, ...state.telemetry].slice(0, 24);

  const logEntry: RoundLogEntry = {
    round: state.round,
    setNumber: state.currentSet,
    stat: state.stat,
    winnerSeat,
    winnerName: SEATS[winnerSeat].name,
    winningSymbol: winningCard.symbol,
    winningValue: formatStatValue(winningCard, state.stat),
    cardsWon: pointsAwarded,
    wasWar,
    wasDoubled: winnerDoubled,
  };

  let logs = [logEntry, ...state.logs].slice(0, 40);
  const seatsWithCards = [0, 1, 2, 3].filter((s) => state.hands[s].length > 0).length;
  const dealComplete = seatsWithCards < 2;

  // Reset per-round 2x active flags
  const resetDoubleActive = [false, false, false, false];

  // ==================== ROUNDS MODE ====================
  if (state.config.gameMode === "rounds") {
    if (state.round >= state.config.targetRounds) {
      const matchWinner = findLeader(totalVault, total24hSum);
      const commitTel = makeTelemetry(
        state.vrfSeedHex,
        rng++,
        "commit_l1",
        state.round,
        "Solana Devnet L1",
        `Committed final match state & badge to L1 (Winner: ${SEATS[matchWinner].name})`
      );
      telemetry = [commitTel, ...telemetry].slice(0, 24);
      return {
        ...state,
        table: [null, null, null, null],
        pot: [],
        setVault,
        totalVault,
        set24hSum,
        total24hSum,
        seatStats,
        doubleActive: resetDoubleActive,
        botActionNote: null,
        warDepth: 0,
        contenders: [false, false, false, false],
        phase: "finished",
        intermission: null,
        winner: matchWinner,
        lastRoundWinner: winnerSeat,
        lastWinningCard: winningCardIdx,
        lastSetBanner: null,
        rngCounter: rng,
        telemetry,
        logs,
      };
    }

    if (dealComplete) {
      const dealLeader = findLeader(totalVault, total24hSum);
      const intermission: IntermissionSummary = {
        kind: "deal_complete",
        title: `DEAL #${state.dealNumber} COMPLETE`,
        subtitle: `Round ${state.round} of ${state.config.targetRounds} finished · ${SEATS[dealLeader].name} leads the table`,
        leaderSeat: dealLeader,
        setNumber: state.currentSet,
        dealNumber: state.dealNumber,
        completedRound: state.round,
      };
      return {
        ...state,
        table: [null, null, null, null],
        pot: [],
        setVault,
        totalVault,
        set24hSum,
        total24hSum,
        seatStats,
        doubleActive: resetDoubleActive,
        botActionNote: null,
        warDepth: 0,
        contenders: [false, false, false, false],
        phase: "intermission",
        intermission,
        lastRoundWinner: winnerSeat,
        lastWinningCard: winningCardIdx,
        lastSetBanner: `Deal #${state.dealNumber} complete.`,
        rngCounter: rng,
        telemetry,
        logs,
      };
    }

    const nextStat = pool[nextRand(pool.length)].key;
    const nextContenders = [0, 1, 2, 3].map((s) => state.hands[s].length > 0);
    const nextState: GameState = {
      ...state,
      table: [null, null, null, null],
      pot: [],
      setVault,
      totalVault,
      set24hSum,
      total24hSum,
      seatStats,
      doubleActive: resetDoubleActive,
      botActionNote: null,
      warDepth: 0,
      round: state.round + 1,
      stat: nextStat,
      contenders: nextContenders,
      phase: "selecting",
      intermission: null,
      lastRoundWinner: winnerSeat,
      lastWinningCard: winningCardIdx,
      lastSetBanner: null,
      rngCounter: rng,
      telemetry,
      logs,
    };
    return maybeQuantBotTacticalSwap(nextState);
  }

  // ==================== SETS MODE ====================
  if (dealComplete) {
    const setWinner = findLeader(setVault, set24hSum);
    setWins[setWinner] += 1;

    const setLog: RoundLogEntry = {
      round: state.round,
      setNumber: state.currentSet,
      stat: state.stat,
      winnerSeat: setWinner,
      winnerName: `SET ${state.currentSet} → ${SEATS[setWinner].name}`,
      winningSymbol: `${setVault[setWinner]} PTS`,
      winningValue: `Sets: ${setWins[setWinner]}/${state.config.setsToWin}`,
      cardsWon: setVault[setWinner],
      wasWar: false,
      setAwarded: true,
    };
    logs = [setLog, ...logs].slice(0, 40);

    if (setWins[setWinner] >= state.config.setsToWin) {
      const commitTel = makeTelemetry(
        state.vrfSeedHex,
        rng++,
        "commit_l1",
        state.round,
        "Solana Devnet L1",
        `Committed Set Match victory to L1 (${SEATS[setWinner].name})`
      );
      telemetry = [commitTel, ...telemetry].slice(0, 24);
      return {
        ...state,
        table: [null, null, null, null],
        pot: [],
        setVault,
        totalVault,
        set24hSum,
        total24hSum,
        setWins,
        seatStats,
        doubleActive: resetDoubleActive,
        botActionNote: null,
        warDepth: 0,
        contenders: [false, false, false, false],
        phase: "finished",
        intermission: null,
        winner: setWinner,
        lastRoundWinner: winnerSeat,
        lastWinningCard: winningCardIdx,
        lastSetBanner: `${SEATS[setWinner].name} claimed Set ${state.currentSet} and won the match!`,
        rngCounter: rng,
        telemetry,
        logs,
      };
    }

    const intermission: IntermissionSummary = {
      kind: "set_complete",
      title: `SET ${state.currentSet} CLAIMED BY ${SEATS[setWinner].name}`,
      subtitle: `First to ${state.config.setsToWin} Sets wins · Swaps & 2x Chips refresh for Set ${state.currentSet + 1}`,
      leaderSeat: setWinner,
      setNumber: state.currentSet,
      dealNumber: state.dealNumber,
      completedRound: state.round,
    };
    return {
      ...state,
      table: [null, null, null, null],
      pot: [],
      setVault,
      totalVault,
      set24hSum,
      total24hSum,
      setWins,
      seatStats,
      doubleActive: resetDoubleActive,
      botActionNote: null,
      warDepth: 0,
      contenders: [false, false, false, false],
      phase: "intermission",
      intermission,
      lastRoundWinner: winnerSeat,
      lastWinningCard: winningCardIdx,
      lastSetBanner: `Set ${state.currentSet} won by ${SEATS[setWinner].name}!`,
      rngCounter: rng,
      telemetry,
      logs,
    };
  }

  const nextStat = pool[nextRand(pool.length)].key;
  const nextContenders = [0, 1, 2, 3].map((s) => state.hands[s].length > 0);
  const nextState: GameState = {
    ...state,
    table: [null, null, null, null],
    pot: [],
    setVault,
    totalVault,
    set24hSum,
    total24hSum,
    seatStats,
    doubleActive: resetDoubleActive,
    botActionNote: null,
    warDepth: 0,
    round: state.round + 1,
    stat: nextStat,
    contenders: nextContenders,
    phase: "selecting",
    intermission: null,
    lastRoundWinner: winnerSeat,
    lastWinningCard: winningCardIdx,
    lastSetBanner: null,
    rngCounter: rng,
    telemetry,
    logs,
  };
  return maybeQuantBotTacticalSwap(nextState);
}

export function continueFromIntermission(state: GameState): GameState {
  if (state.phase !== "intermission" || !state.intermission) return state;

  const dealt = dealFreshHands(state.vrfSeedHex, state.rngCounter);
  let rng = dealt.nextCounter;
  const pool = getStatPool(state.config.statMode);
  const nextStat = pool[hashStep(state.vrfSeedHex, rng++) % pool.length].key;

  const isSetBreak = state.intermission.kind === "set_complete";
  const nextSeatStats = isSetBreak
    ? state.seatStats.map((st) => ({
        ...st,
        setRoundsWon: 0,
        setCardsCaptured: 0,
        setNet24hPct: 0,
      }))
    : state.seatStats;

  const dealTel = makeTelemetry(
    state.vrfSeedHex,
    rng++,
    "vrf_roll",
    state.round + 1,
    "MagicBlock VRF",
    `${isSetBreak ? `Set ${state.currentSet + 1}` : `Deal #${state.dealNumber + 1}`} reshuffled → ${ALL_STATS_META[nextStat].label}`
  );

  return {
    ...state,
    hands: dealt.hands,
    table: [null, null, null, null],
    pot: [],
    setVault: isSetBreak ? [0, 0, 0, 0] : state.setVault,
    set24hSum: isSetBreak ? [0, 0, 0, 0] : state.set24hSum,
    seatStats: nextSeatStats,
    swapUsed: isSetBreak ? [false, false, false, false] : state.swapUsed,
    doubleUsed: isSetBreak ? [false, false, false, false] : state.doubleUsed,
    doubleActive: [false, false, false, false],
    botActionNote: null,
    currentSet: isSetBreak ? state.currentSet + 1 : state.currentSet,
    dealNumber: state.dealNumber + 1,
    round: state.round + 1,
    stat: nextStat,
    contenders: [true, true, true, true],
    warDepth: 0,
    phase: "selecting",
    intermission: null,
    lastSetBanner: null,
    rngCounter: rng,
    telemetry: [dealTel, ...state.telemetry].slice(0, 24),
  };
}

/**
 * Builds an MVP Trophy Card when the human wins a match.
 */
export function buildWinnerTrophy(
  game: GameState,
  walletLabel: string,
  totalWinsAfter: number
): TrophyCard | null {
  if (game.winner !== 0) return null;
  const st = game.seatStats[0];
  const cardIdx = st.bestCardIndex ?? game.lastWinningCard ?? 0;
  const mvpCard = game.deck[cardIdx] || game.deck[0];
  const badgeTier: TrophyCard["badgeTier"] =
    totalWinsAfter >= 10 ? "Gold" : totalWinsAfter >= 3 ? "Silver" : "Bronze";

  return {
    trophyId: `TC-${game.matchId}-${mvpCard.symbol}`,
    earnedAt: new Date().toISOString(),
    matchId: game.matchId,
    wallet: walletLabel,
    deckTheme: game.config.deckTheme,
    gameMode: game.config.gameMode,
    statMode: game.config.statMode,
    badgeTier,
    vaultScore: game.totalVault[0],
    winningStatLabel: st.bestCardStatLabel || ALL_STATS_META[game.stat].shortLabel,
    winningStatValue: st.bestCardValue || formatStatValue(mvpCard, game.stat),
    card: mvpCard,
  };
}
