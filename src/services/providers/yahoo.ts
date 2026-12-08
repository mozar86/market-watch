import type { DailyOhlc, OhlcBar, UnifiedQuote } from '../../types/market';
import { fetchJson, isValidPrice, isoFromUnixSeconds, makeBar, utcDate, type Provider } from './common';

/**
 * Yahoo Finance — provedor de fallback (prioridade 4), sem chave.
 * NÃO é uma API oficial: usa o endpoint público de chart, que o Yahoo
 * pode bloquear ou alterar sem aviso. Sem streaming — só polling.
 * Cobertura verificada em 2026-12-07: os 8 pares FX e o DXY existem;
 * XAUUSD=X NÃO existe (404) — o ouro é indisponível neste provedor,
 * sem inventar outro símbolo (o futuro GC=F é outro instrumento).
 */

const BASE_URL = 'https://query1.finance.yahoo.com/v8/finance/chart';

/** Símbolo interno do app -> símbolo no Yahoo. Sem entrada = indisponível. */
export const YAHOO_SYMBOLS: Record<string, string> = {
  EURUSD: 'EURUSD=X',
  GBPUSD: 'GBPUSD=X',
  USDJPY: 'USDJPY=X',
  USDCHF: 'USDCHF=X',
  AUDUSD: 'AUDUSD=X',
  USDCAD: 'USDCAD=X',
  NZDUSD: 'NZDUSD=X',
  USDBRL: 'BRL=X',
  DXY: 'DX-Y.NYB',
  // XAUUSD: sem símbolo de ouro à vista no Yahoo (XAUUSD=X retorna 404).
};

interface YahooChartResult {
  meta?: {
    regularMarketPrice?: number;
    regularMarketTime?: number;
    regularMarketDayHigh?: number;
    regularMarketDayLow?: number;
    marketState?: string;
  };
  timestamp?: number[];
  indicators?: { quote?: Array<{ open?: Array<number | null>; high?: Array<number | null>; low?: Array<number | null>; close?: Array<number | null> }> };
}

interface YahooChartResponse {
  chart?: {
    result?: YahooChartResult[];
    error?: unknown;
  };
}

async function fetchChart(yahooSymbol: string): Promise<YahooChartResult | null> {
  const data = await fetchJson<YahooChartResponse>(
    `${BASE_URL}/${encodeURIComponent(yahooSymbol)}?range=5d&interval=1d`,
  );
  const result = data.chart?.result?.[0];
  return result ?? null;
}

function marketStateFrom(metaMarketState: string | undefined): 'open' | 'closed' | undefined {
  if (metaMarketState === 'REGULAR') return 'open';
  if (metaMarketState === 'CLOSED') return 'closed';
  return undefined;
}

function barsFrom(result: YahooChartResult): OhlcBar[] {
  const timestamps = result.timestamp ?? [];
  const quote = result.indicators?.quote?.[0];
  if (!quote) return [];
  const bars: OhlcBar[] = [];
  for (let i = 0; i < timestamps.length; i += 1) {
    const open = quote.open?.[i];
    const high = quote.high?.[i];
    const low = quote.low?.[i];
    const close = quote.close?.[i];
    if (!isValidPrice(open) || !isValidPrice(high) || !isValidPrice(low) || !isValidPrice(close)) {
      continue;
    }
    const openTime = isoFromUnixSeconds(timestamps[i]);
    if (!openTime) continue;
    bars.push(makeBar(openTime, open, high, low, close, false));
  }
  return bars;
}

export const yahooProvider: Provider = {
  source: 'yahoo',
  enabled: true,

  async fetchQuotes(symbols: string[]): Promise<UnifiedQuote[]> {
    const results = await Promise.allSettled(
      symbols.map(async (apiSymbol) => {
        const yahooSymbol = YAHOO_SYMBOLS[apiSymbol];
        if (!yahooSymbol) return null;
        const result = await fetchChart(yahooSymbol);
        const meta = result?.meta;
        const price = meta?.regularMarketPrice;
        const timestamp = isoFromUnixSeconds(meta?.regularMarketTime);
        if (!isValidPrice(price) || !timestamp) return null;
        const bars = result ? barsFrom(result) : [];
        const todayBar = bars[bars.length - 1];
        return {
          apiSymbol,
          mid: price,
          high: meta?.regularMarketDayHigh ?? todayBar?.high ?? price,
          low: meta?.regularMarketDayLow ?? todayBar?.low ?? price,
          timestamp,
          source: 'yahoo' as const,
          marketState: marketStateFrom(meta?.marketState),
        } satisfies UnifiedQuote;
      }),
    );
    const quotes: UnifiedQuote[] = [];
    for (const r of results) {
      if (r.status === 'fulfilled' && r.value) quotes.push(r.value);
    }
    return quotes;
  },

  async fetchDailyOhlc(symbol: string): Promise<DailyOhlc | null> {
    const yahooSymbol = YAHOO_SYMBOLS[symbol];
    if (!yahooSymbol) return null;
    const result = await fetchChart(yahooSymbol);
    if (!result) return null;
    const bars = barsFrom(result);
    if (bars.length === 0) return null;
    const todayUtc = utcDate(new Date().toISOString());
    const today = bars.find((b) => utcDate(b.openTime) === todayUtc) ?? null;
    const previous =
      bars
        .filter((b) => utcDate(b.openTime) < todayUtc)
        .sort((a, b) => (a.openTime < b.openTime ? 1 : -1))[0] ?? null;
    return {
      today: today ? { ...today, isOpen: true } : null,
      previous,
    };
  },
};
