import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";
import fallbackData from "../../../../data/snapshot.json";
import { DeckResponse, DeckTheme, TokenCardData } from "@/lib/types";

const POOL_CACHE_TTL_MS = 3 * 60 * 1000; // Cache raw pools per theme for 3 minutes

const EXCLUDED_IDS = new Set([
  "tether", "usd-coin", "dai", "first-digital-usd", "ethena-usde", "usds",
  "paypal-usd", "true-usd", "frax", "legacy-frax-dollar", "usd1-wlfi",
  "ripple-usd", "usual-usd", "usdd", "euro-coin", "tether-gold", "pax-gold",
  "wrapped-bitcoin", "staked-ether", "weth", "wrapped-steth", "wrapped-eeth",
  "coinbase-wrapped-btc", "binance-peg-weth", "wrapped-sol", "jito-staked-sol",
  "marinade-staked-sol", "lido-dao-staked-eth", "rocket-pool-eth", "susds",
  "wrapped-solana", "binance-staked-sol", "bybit-staked-sol", "jupiter-staked-sol",
]);

const EXCLUDED_SYMBOLS = new Set([
  "USDT", "USDC", "DAI", "FDUSD", "USDE", "USDS", "PYUSD", "TUSD", "FRAX",
  "BUSD", "USDD", "EURC", "RLUSD", "USD1", "USD0", "SUSDS", "SUSDE", "GHO",
  "WBTC", "WETH", "STETH", "WSTETH", "WEETH", "CBBTC", "CBETH", "WSOL", "MSOL",
  "JITOSOL", "BNSOL", "RETH", "PAXG", "XAUT", "BBSOL", "JUPSOL", "INF",
]);

const PALETTE = [
  "#9945FF", "#F7931A", "#50E3C2", "#4DA2FF", "#C7F284", "#F9A825",
  "#E6A266", "#4CAF50", "#7AB8FF", "#375BD2", "#B6509E", "#E84142",
  "#FF007A", "#5AC4BE", "#8CE99A", "#7C5CFF", "#D946EF", "#00EC97",
  "#38BDF8", "#F3BA2F", "#627EEA", "#C2A633", "#FB7185", "#FACC15",
];

interface RawMarketCoin {
  id: string;
  symbol: string;
  name: string;
  image: string;
  current_price?: number | null;
  market_cap_rank?: number | null;
  price_change_percentage_24h: number | null;
  price_change_percentage_7d_in_currency?: number | null;
  total_volume: number | null;
  market_cap: number | null;
  sparkline_in_7d?: { price?: number[] };
}

interface CachedPool {
  source: "coingecko-analyst" | "coingecko-demo";
  fetchedAt: string;
  trending: TokenCardData[];
  marketList: TokenCardData[];
  expiresAt: number;
}

const poolCache: Partial<Record<DeckTheme, CachedPool>> = {};

function parseTheme(raw: string | null): DeckTheme {
  if (raw === "meme") return "meme";
  return "full";
}

const DERIV_NAME_RE =
  /\b(usd|usdt|usdc|dollar|euro|treasury|t-bill|stablecoin|staked|restaked|wrapped|bridged|pegged|liquid staking|tether gold|pax gold)\b/i;

function isExcluded(c: RawMarketCoin): boolean {
  const id = (c.id || "").toLowerCase();
  const sym = (c.symbol || "").toUpperCase();
  const name = (c.name || "").toLowerCase();
  if (EXCLUDED_IDS.has(id) || EXCLUDED_SYMBOLS.has(sym)) return true;
  if (
    sym.includes("USD") || sym.startsWith("EUR") || sym.includes("XAU") || sym.includes("PAXG") ||
    (sym.endsWith("SOL") && sym !== "SOL") ||
    (sym.endsWith("BTC") && sym !== "BTC") ||
    (sym.endsWith("ETH") && sym !== "ETH")
  ) return true;
  if (DERIV_NAME_RE.test(name) || DERIV_NAME_RE.test(id.replace(/-/g, " "))) return true;
  const p = c.current_price ?? 0;
  const c24 = Math.abs(c.price_change_percentage_24h ?? 0);
  const c7 = Math.abs(c.price_change_percentage_7d_in_currency ?? 0);
  return p >= 0.985 && p <= 1.015 && c24 < 0.6 && c7 < 1.0;
}

function downsampleSparkline(prices?: number[]): number[] {
  if (!prices || prices.length === 0) return [1, 1.02, 1.01, 1.04, 1.03, 1.05, 1.06];
  const target = 16;
  const step = Math.max(1, Math.floor(prices.length / target));
  const out: number[] = [];
  for (let i = 0; i < prices.length && out.length < target; i += step) {
    out.push(prices[i]);
  }
  if (out[out.length - 1] !== prices[prices.length - 1]) {
    out.push(prices[prices.length - 1]);
  }
  return out;
}

function mapMarketCoin(c: RawMarketCoin, isTrending: boolean, idx: number): TokenCardData {
  const volumeUsd = Math.round(c.total_volume ?? 0);
  const marketCapUsd = Math.round(c.market_cap ?? 0);
  const volMcapPct = marketCapUsd > 0 ? Number(((volumeUsd / marketCapUsd) * 100).toFixed(2)) : 0;

  return {
    id: c.id,
    symbol: (c.symbol || "TKN").toUpperCase().slice(0, 8),
    name: c.name || c.id,
    image: c.image || "",
    currentPrice: c.current_price ?? undefined,
    marketCapRank: c.market_cap_rank ?? null,
    change24h: Number((c.price_change_percentage_24h ?? 0).toFixed(2)),
    change7d: Number((c.price_change_percentage_7d_in_currency ?? 0).toFixed(2)),
    volumeUsd,
    marketCapUsd,
    volMcapPct,
    isTrending,
    accent: PALETTE[idx % PALETTE.length],
    sparkline: downsampleSparkline(c.sparkline_in_7d?.price),
  };
}

function shuffleCopy<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function buildStratifiedDeck(
  theme: DeckTheme,
  trending: TokenCardData[],
  marketList: TokenCardData[]
): TokenCardData[] {
  const seen = new Set<string>();
  const deck: TokenCardData[] = [];

  const takeFrom = (candidates: TokenCardData[], limit: number) => {
    let added = 0;
    for (const c of shuffleCopy(candidates)) {
      if (added >= limit || deck.length >= 24) break;
      if (seen.has(c.id)) continue;
      seen.add(c.id);
      deck.push(c);
      added++;
    }
  };

  if (theme === "full") {
    takeFrom(trending, 8);
    takeFrom(marketList.slice(0, 20), 4);
    takeFrom(marketList.slice(20, 70), 6);
    takeFrom(marketList.slice(70, 150), 6);
  } else {
    // Theme decks (Solana Ecosystem or Meme Arena): stratified across top, mid & long-tail of that category
    takeFrom(marketList.slice(0, 12), 8);
    takeFrom(marketList.slice(12, 35), 8);
    takeFrom(marketList.slice(35, 100), 8);
  }

  if (deck.length < 24) {
    takeFrom([...trending, ...marketList], 24 - deck.length);
  }

  return deck.map((c, idx) => ({ ...c, accent: PALETTE[idx % PALETTE.length] }));
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const forceRefresh = searchParams.get("refresh") === "1";
  const theme = parseTheme(searchParams.get("theme"));
  const noStore = { "Cache-Control": "no-store, max-age=0" };

  const cached = poolCache[theme];
  if (!forceRefresh && cached && Date.now() < cached.expiresAt) {
    return NextResponse.json(
      {
        source: cached.source,
        theme,
        fetchedAt: cached.fetchedAt,
        cards: buildStratifiedDeck(theme, cached.trending, cached.marketList),
      } satisfies DeckResponse,
      { headers: { ...noStore, "X-Deck-Source": `${cached.source}-cache` } }
    );
  }
  const apiKey = process.env.COINGECKO_API_KEY?.trim();
  const tier = (process.env.COINGECKO_API_TIER || "demo").trim().toLowerCase();
  const hasKey = Boolean(apiKey && apiKey !== "your_coingecko_analyst_api_key");
  const isPro = tier === "pro" || tier === "analyst";

  type Attempt = { baseUrl: string; headers: Record<string, string>; source: CachedPool["source"] };
  const attempts: Attempt[] = [];
  if (hasKey && isPro) {
    attempts.push({
      baseUrl: "https://pro-api.coingecko.com/api/v3",
      headers: { accept: "application/json", "x-cg-pro-api-key": apiKey! },
      source: "coingecko-analyst",
    });
  }
  if (hasKey) {
    attempts.push({
      baseUrl: "https://api.coingecko.com/api/v3",
      headers: { accept: "application/json", "x-cg-demo-api-key": apiKey! },
      source: "coingecko-demo",
    });
  }
  attempts.push({
    baseUrl: "https://api.coingecko.com/api/v3",
    headers: { accept: "application/json" },
    source: "coingecko-demo",
  });
  const cat = theme === "meme" ? "&category=meme-token" : "";
  const perPage = theme === "full" ? 150 : 100;
  let lastErr: unknown = null;

  for (const a of attempts) {
    try {
      const mUrl = `${a.baseUrl}/coins/markets?vs_currency=usd${cat}&order=market_cap_desc&per_page=${perPage}&page=1&sparkline=true&price_change_percentage=24h,7d`;
      const mRes = await fetch(mUrl, { headers: a.headers, cache: "no-store" });
      if (!mRes.ok) throw new Error(`CG ${a.source} (${theme}): ${mRes.status}`);
      const rawMarkets: RawMarketCoin[] = await mRes.json();

      let trendingIdSet = new Set<string>();
      let cleanTrending: TokenCardData[] = [];
      if (theme === "full") {
        const tRes = await fetch(`${a.baseUrl}/search/trending`, { headers: a.headers, cache: "no-store" });
        if (tRes.ok) {
          const tJson = await tRes.json();
          const ids = (tJson?.coins || [])
            .map((e: { item?: { id?: string } }) => e?.item?.id)
            .filter((id: unknown): id is string => typeof id === "string" && !EXCLUDED_IDS.has(id));
          trendingIdSet = new Set(ids);
          if (ids.length > 0) {
            const idsParam = encodeURIComponent(ids.slice(0, 15).join(","));
            const tmRes = await fetch(`${a.baseUrl}/coins/markets?vs_currency=usd&ids=${idsParam}&sparkline=true&price_change_percentage=24h,7d`, { headers: a.headers, cache: "no-store" });
            if (tmRes.ok) {
              const rawT: RawMarketCoin[] = await tmRes.json();
              cleanTrending = rawT
                .filter((c) => !isExcluded(c) && (c.market_cap ?? 0) > 0 && (c.total_volume ?? 0) > 0)
                .map((c, i) => mapMarketCoin(c, true, i));
            }
          }
        }
      }
      const cleanMarkets = rawMarkets
        .filter((c) => !isExcluded(c) && (c.market_cap ?? 0) > 0 && (c.total_volume ?? 0) > 0)
        .map((c, i) => mapMarketCoin(c, trendingIdSet.has(c.id), i));
      const cards = buildStratifiedDeck(theme, cleanTrending, cleanMarkets);
      if (cards.length < 24) throw new Error(`Insufficient tokens (${theme}): ${cards.length}`);

      const fetchedAt = new Date().toISOString();
      poolCache[theme] = { source: a.source, fetchedAt, trending: cleanTrending, marketList: cleanMarkets, expiresAt: Date.now() + POOL_CACHE_TTL_MS };
      return NextResponse.json(
        { source: a.source, theme, fetchedAt, cards } satisfies DeckResponse,
        { headers: { ...noStore, "X-Deck-Source": a.source } }
      );
    } catch (err) {
      lastErr = err;
    }
  }
  console.error(`[Ticker Clash] CoinGecko failed (${theme}):`, lastErr);
  return NextResponse.json(
    { ...(fallbackData as DeckResponse), theme, cards: shuffleCopy((fallbackData as DeckResponse).cards) },
    { headers: { ...noStore, "X-Deck-Source": "fallback" } }
  );
}
