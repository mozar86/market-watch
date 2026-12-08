import type { DailyOhlc, OhlcBar, QuoteSource, UnifiedQuote } from '../../types/market';

/**
 * Contrato comum de todos os provedores de cotação.
 * Um provedor que falha (rede, HTTP, símbolo ausente, sem chave)
 * retorna lista vazia / null — nunca lança para o orquestrador,
 * que trata cada provedor com Promise.allSettled.
 */
export interface Provider {
  source: QuoteSource;
  /** false = provedor desligado (ex.: sem chave configurada). */
  enabled: boolean;
  fetchQuotes(symbols: string[]): Promise<UnifiedQuote[]>;
  fetchDailyOhlc(symbol: string): Promise<DailyOhlc | null>;
}

export async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, init);
  if (!response.ok) {
    throw new Error(`HTTP ${response.status} em ${url}`);
  }
  return (await response.json()) as T;
}

export function isoFromUnixSeconds(seconds: number | null | undefined): string | null {
  if (seconds === null || seconds === undefined || !Number.isFinite(seconds) || seconds <= 0) {
    return null;
  }
  return new Date(seconds * 1000).toISOString();
}

export function isValidPrice(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0;
}

export function makeBar(
  openTime: string,
  open: number,
  high: number,
  low: number,
  close: number,
  isOpen: boolean,
): OhlcBar {
  return { openTime, open, high, low, close, volume: 0, tickVolume: 0, isOpen };
}

/** Data UTC (AAAA-MM-DD) de um ISO — usada para identificar a barra de hoje. */
export function utcDate(iso: string): string {
  return iso.slice(0, 10);
}
