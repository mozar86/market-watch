import type { DailyOhlc, UnifiedQuote } from '../../types/market';
import { fetchJson, isValidPrice, isoFromUnixSeconds, makeBar, utcDate, type Provider } from './common';

/**
 * Finnhub — prioridade 2, só com chave (import.meta.env.VITE_FINNHUB_TOKEN).
 * API oficial: https://finnhub.io/docs/api — plano grátis: 60 chamadas/min.
 *
 * Ressalvas verificadas na documentação oficial (2026-12-08):
 * - `/quote` é documentado para ações dos EUA; para FX o caminho
 *   documentado é o WebSocket de trades ou `/forex/candle`.
 * - `/forex/candle` é Premium (pago): com chave grátis ele deve
 *   retornar 403 — o adaptador trata como indisponível, sem quebrar.
 * - DXY: nenhum símbolo de índice do dólar foi encontrado na
 *   documentação — indisponível neste provedor, sem inventar.
 * - O WebSocket de trades cobre FX da OANDA (FXCM, Forex.com e FHFX
 *   não têm streaming, segundo a documentação).
 */

const BASE_URL = 'https://finnhub.io/api/v1';
const WS_URL = 'wss://ws.finnhub.io';

export const FINNHUB_TOKEN: string | undefined =
  (import.meta.env.VITE_FINNHUB_TOKEN as string | undefined) || undefined;

/** Símbolo interno do app -> símbolo no Finnhub. Sem entrada = indisponível. */
export const FINNHUB_SYMBOLS: Record<string, string> = {
  EURUSD: 'OANDA:EUR_USD',
  GBPUSD: 'OANDA:GBP_USD',
  USDJPY: 'OANDA:USD_JPY',
  USDCHF: 'OANDA:USD_CHF',
  AUDUSD: 'OANDA:AUD_USD',
  USDCAD: 'OANDA:USD_CAD',
  NZDUSD: 'OANDA:NZD_USD',
  USDBRL: 'OANDA:USD_BRL',
  XAUUSD: 'OANDA:XAU_USD',
  // DXY: sem símbolo confirmado na documentação do Finnhub.
};

const REVERSE_SYMBOLS: Record<string, string> = Object.fromEntries(
  Object.entries(FINNHUB_SYMBOLS).map(([api, finnhub]) => [finnhub, api]),
);

interface FinnhubQuoteResponse {
  c?: number;
  h?: number;
  l?: number;
  o?: number;
  pc?: number;
  t?: number;
}

interface FinnhubCandleResponse {
  c?: number[];
  h?: number[];
  l?: number[];
  o?: number[];
  t?: number[];
  s?: string;
}

function quoteUrl(path: string, params: Record<string, string>): string {
  const query = new URLSearchParams({ ...params, token: FINNHUB_TOKEN ?? '' }).toString();
  return `${BASE_URL}${path}?${query}`;
}

export const finnhubProvider: Provider = {
  source: 'finnhub',
  enabled: FINNHUB_TOKEN !== undefined,

  async fetchQuotes(symbols: string[]): Promise<UnifiedQuote[]> {
    if (!FINNHUB_TOKEN) return [];
    const results = await Promise.allSettled(
      symbols.map(async (apiSymbol) => {
        const finnhubSymbol = FINNHUB_SYMBOLS[apiSymbol];
        if (!finnhubSymbol) return null;
        const data = await fetchJson<FinnhubQuoteResponse>(
          quoteUrl('/quote', { symbol: finnhubSymbol }),
        );
        const timestamp = isoFromUnixSeconds(data.t);
        if (!isValidPrice(data.c) || !timestamp) return null;
        return {
          apiSymbol,
          mid: data.c,
          high: isValidPrice(data.h) ? data.h : data.c,
          low: isValidPrice(data.l) ? data.l : data.c,
          timestamp,
          source: 'finnhub' as const,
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
    if (!FINNHUB_TOKEN) return null;
    const finnhubSymbol = FINNHUB_SYMBOLS[symbol];
    if (!finnhubSymbol) return null;
    const now = Math.floor(Date.now() / 1000);
    const from = now - 4 * 24 * 60 * 60;
    const data = await fetchJson<FinnhubCandleResponse>(
      quoteUrl('/forex/candle', {
        symbol: finnhubSymbol,
        resolution: 'D',
        from: String(from),
        to: String(now),
      }),
    );
    if (data.s !== 'ok' || !data.t || data.t.length === 0) return null;
    const bars = data.t
      .map((t, i) => {
        const open = data.o?.[i];
        const high = data.h?.[i];
        const low = data.l?.[i];
        const close = data.c?.[i];
        const openTime = isoFromUnixSeconds(t);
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

/**
 * WebSocket de trades do Finnhub (tempo real, quando há chave).
 * Uma única conexão; reconexão simples com backoff feita pelo chamador
 * através de `onClose`. Ticks chegam como { type: 'trade', data: [...] }.
 */
export type FinnhubStreamCallbacks = {
  onQuote: (quote: UnifiedQuote) => void;
  onOpen: () => void;
  onClose: () => void;
};

let finnhubSocket: WebSocket | null = null;

export function startFinnhubStream(symbols: string[], callbacks: FinnhubStreamCallbacks): void {
  if (!FINNHUB_TOKEN || finnhubSocket) return;
  const socket = new WebSocket(`${WS_URL}?token=${encodeURIComponent(FINNHUB_TOKEN)}`);
  finnhubSocket = socket;

  socket.onopen = () => {
    for (const apiSymbol of symbols) {
      const finnhubSymbol = FINNHUB_SYMBOLS[apiSymbol];
      if (finnhubSymbol) {
        socket.send(JSON.stringify({ type: 'subscribe', symbol: finnhubSymbol }));
      }
    }
    callbacks.onOpen();
  };

  socket.onmessage = (event: MessageEvent) => {
    try {
      const msg = JSON.parse(String(event.data)) as {
        type?: string;
        data?: Array<{ s?: string; p?: number; t?: number }>;
      };
      if (msg.type !== 'trade' || !Array.isArray(msg.data)) return;
      for (const trade of msg.data) {
        const apiSymbol = trade.s ? REVERSE_SYMBOLS[trade.s] : undefined;
        const timestamp = isoFromUnixSeconds(trade.t ? Math.floor(trade.t / 1000) : null);
        if (!apiSymbol || !isValidPrice(trade.p) || !timestamp) continue;
        callbacks.onQuote({
          apiSymbol,
          mid: trade.p,
          high: trade.p,
          low: trade.p,
          timestamp,
          source: 'finnhub',
        });
      }
    } catch {
      // Mensagem que não é JSON de trade: ignorar.
    }
  };

  socket.onclose = () => {
    if (finnhubSocket === socket) finnhubSocket = null;
    callbacks.onClose();
  };

  socket.onerror = () => {
    // onclose cuidará da reconexão no hook.
  };
}

export function stopFinnhubStream(): void {
  if (finnhubSocket) {
    try {
      finnhubSocket.close();
    } catch {
      // Já fechado.
    }
    finnhubSocket = null;
  }
}
