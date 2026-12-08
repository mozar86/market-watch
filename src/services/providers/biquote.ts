import type { BiquoteTick, DailyOhlc, OhlcResponse, UnifiedQuote } from '../../types/market';
import { fetchJson, type Provider } from './common';

/**
 * Biquote — SUSPENSA por decisão do usuário (2026-12-08).
 * O adaptador e o SignalR continuam no código, mas o provedor só é
 * habilitado com VITE_ENABLE_BIQUOTE=true. Sem isso, o orquestrador
 * não o consulta e a UI não o mostra como fonte ativa.
 * Base oficial: https://biquote.io (docs: https://api.biquote.io/docs/).
 * Tempo real via SignalR (ver src/services/signalR.ts); aqui só o REST.
 */

export const BIQUOTE_ENABLED: boolean =
  import.meta.env.VITE_ENABLE_BIQUOTE === 'true';

const BASE_URL = 'https://biquote.io/api';

/** Converte um tick da Biquote para o formato unificado. */
export function toUnifiedQuote(tick: BiquoteTick): UnifiedQuote {
  return {
    apiSymbol: tick.symbol,
    mid: tick.mid,
    bid: tick.bid,
    ask: tick.ask,
    high: tick.high,
    low: tick.low,
    timestamp: tick.timestamp,
    source: 'biquote',
    marketState: tick.marketState,
    stale: tick.stale || tick.quoteAgeSeconds > 60,
  };
}

async function fetchLatest(symbols: string[]): Promise<Record<string, BiquoteTick>> {
  const query = symbols.map((s) => `symbols=${encodeURIComponent(s)}`).join('&');
  return fetchJson<Record<string, BiquoteTick>>(`${BASE_URL}/latest?${query}`);
}

async function fetchDailyOhlcRaw(symbol: string): Promise<OhlcResponse> {
  return fetchJson<OhlcResponse>(
    `${BASE_URL}/${encodeURIComponent(symbol)}/ohlc?interval=1d&limit=2`,
  );
}

export const biquoteProvider: Provider = {
  source: 'biquote',
  enabled: BIQUOTE_ENABLED,

  async fetchQuotes(symbols: string[]): Promise<UnifiedQuote[]> {
    const latest = await fetchLatest(symbols);
    return symbols
      .map((s) => latest[s])
      .filter((t): t is BiquoteTick => t !== undefined && typeof t?.mid === 'number')
      .map(toUnifiedQuote);
  },

  async fetchDailyOhlc(symbol: string): Promise<DailyOhlc | null> {
    const { bars } = await fetchDailyOhlcRaw(symbol);
    return {
      today: bars.find((b) => b.isOpen) ?? null,
      previous: bars.find((b) => !b.isOpen) ?? null,
    };
  },
};
