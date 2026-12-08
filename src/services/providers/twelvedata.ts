import type { DailyOhlc, UnifiedQuote } from '../../types/market';
import { fetchJson, isValidPrice, isoFromUnixSeconds, makeBar, utcDate, type Provider } from './common';

/**
 * Twelve Data — prioridade 3, só com chave
 * (import.meta.env.VITE_TWELVEDATA_KEY) e SÓ sob demanda.
 * API oficial: https://twelvedata.com/docs/market-data
 * Plano grátis: 8 créditos/min, 800 créditos/dia — por isso o
 * orquestrador só chama este provedor quando os outros falham para
 * aquele símbolo, nunca em polling contínuo.
 * DXY: símbolo não confirmado na documentação consultada —
 * indisponível neste provedor, sem inventar.
 */

const BASE_URL = 'https://api.twelvedata.com';

export const TWELVEDATA_KEY: string | undefined =
  (import.meta.env.VITE_TWELVEDATA_KEY as string | undefined) || undefined;

/** Símbolo interno do app -> símbolo no Twelve Data. */
export const TWELVEDATA_SYMBOLS: Record<string, string> = {
  EURUSD: 'EUR/USD',
  GBPUSD: 'GBP/USD',
  USDJPY: 'USD/JPY',
  USDCHF: 'USD/CHF',
  AUDUSD: 'AUD/USD',
  USDCAD: 'USD/CAD',
  NZDUSD: 'NZD/USD',
  USDBRL: 'USD/BRL',
  XAUUSD: 'XAU/USD',
  // DXY: símbolo não confirmado na documentação.
};

interface TwelveQuoteResponse {
  symbol?: string;
  open?: string;
  high?: string;
  low?: string;
  close?: string;
  datetime?: string;
  timestamp?: number;
  is_market_open?: boolean;
  status?: string;
  code?: number;
  message?: string;
}

interface TwelveTimeSeriesResponse {
  meta?: { symbol?: string };
  values?: Array<{ datetime?: string; open?: string; high?: string; low?: string; close?: string }>;
  status?: string;
  code?: number;
  message?: string;
}

function withKey(path: string, params: Record<string, string>): string {
  const query = new URLSearchParams({ ...params, apikey: TWELVEDATA_KEY ?? '' }).toString();
  return `${BASE_URL}${path}?${query}`;
}

export const twelvedataProvider: Provider = {
  source: 'twelvedata',
  enabled: TWELVEDATA_KEY !== undefined,

  async fetchQuotes(symbols: string[]): Promise<UnifiedQuote[]> {
    if (!TWELVEDATA_KEY) return [];
    const results = await Promise.allSettled(
      symbols.map(async (apiSymbol) => {
        const tdSymbol = TWELVEDATA_SYMBOLS[apiSymbol];
        if (!tdSymbol) return null;
        const data = await fetchJson<TwelveQuoteResponse>(
          withKey('/quote', { symbol: tdSymbol }),
        );
        const close = data.close ? Number.parseFloat(data.close) : Number.NaN;
        const timestamp =
          isoFromUnixSeconds(data.timestamp) ??
          (data.datetime ? new Date(data.datetime).toISOString() : null);
        if (!isValidPrice(close) || !timestamp || Number.isNaN(new Date(timestamp).getTime())) {
          return null;
        }
        const high = data.high ? Number.parseFloat(data.high) : close;
        const low = data.low ? Number.parseFloat(data.low) : close;
        return {
          apiSymbol,
          mid: close,
          high: isValidPrice(high) ? high : close,
          low: isValidPrice(low) ? low : close,
          timestamp,
          source: 'twelvedata' as const,
          marketState: data.is_market_open === undefined ? undefined : data.is_market_open ? 'open' : 'closed',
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
    if (!TWELVEDATA_KEY) return null;
    const tdSymbol = TWELVEDATA_SYMBOLS[symbol];
    if (!tdSymbol) return null;
    const data = await fetchJson<TwelveTimeSeriesResponse>(
      withKey('/time_series', { symbol: tdSymbol, interval: '1day', outputsize: '2' }),
    );
    const values = data.values ?? [];
    if (values.length === 0) return null;
    const bars = values
      .map((v) => {
        const open = v.open ? Number.parseFloat(v.open) : Number.NaN;
        const high = v.high ? Number.parseFloat(v.high) : Number.NaN;
        const low = v.low ? Number.parseFloat(v.low) : Number.NaN;
        const close = v.close ? Number.parseFloat(v.close) : Number.NaN;
        const openTime = v.datetime ? new Date(v.datetime).toISOString() : null;
        if (!openTime || !isValidPrice(open) || !isValidPrice(high) || !isValidPrice(low) || !isValidPrice(close)) {
          return null;
        }
        return makeBar(openTime, open, high, low, close, false);
      })
      .filter((b): b is NonNullable<typeof b> => b !== null);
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
