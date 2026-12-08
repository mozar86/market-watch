/**
 * Tipos TypeScript definidos a partir das respostas reais da Biquote,
 * verificadas em 2026-12-07 (ver validacao-biquote-market-watch-2026-12-07.md).
 *
 * Regras que estes tipos impõem:
 * - `last` e `volume` são sempre 0 para FX/CFD: não existem aqui.
 * - `dayDiffPercent` NÃO é usado em lugar nenhum: a variação é sempre
 *   calculada a partir da abertura da barra diária aberta.
 * - `time` (formato MetaTrader) não é usado: usa-se `timestamp` (ISO).
 */

/** Tick retornado por GET /api/{symbol} e GET /api/latest. */
export interface BiquoteTick {
  symbol: string;
  description: string;
  bid: number;
  ask: number;
  /** Preço de referência. */
  mid: number;
  spread: number;
  high: number;
  low: number;
  direction: 'UP' | 'DOWN' | 'FLAT';
  /** Campo da API — NÃO usar para exibir variação (diverge da abertura do dia). */
  dayDiffPercent: number;
  /** ISO 8601 UTC. Único campo de horário confiável. */
  timestamp: string;
  source: string;
  marketState: 'open' | 'closed';
  stale: boolean;
  quoteAgeSeconds: number;
  lastQuoteAt: string;
}

/** Uma barra OHLC diária de GET /api/{symbol}/ohlc?interval=1d. */
export interface OhlcBar {
  openTime: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  tickVolume: number;
  /** true = barra do dia corrente, ainda aberta. */
  isOpen: boolean;
}

export interface OhlcResponse {
  symbol: string;
  interval: string;
  bars: OhlcBar[];
}

export type ConnectionStatus =
  | 'connecting'
  | 'connected'
  | 'reconnecting'
  | 'disconnected';

export type MarketState = 'open' | 'closed' | 'unknown';

/**
 * Origem de uma cotação unificada, em ordem de prioridade do orquestrador:
 * 1) Finnhub (principal, só com chave),
 * 2) Twelve Data (só com chave, só sob demanda),
 * 3) Yahoo Finance (sem chave, sem API oficial),
 * 4) Biquote (SUSPENSA por decisão do usuário — só volta com
 *    VITE_ENABLE_BIQUOTE=true; sem isso não é consultada nem exibida).
 * FXCM NÃO é uma fonte: exige conta de trading e foi descartado por
 * questões regulatórias (ver README).
 */
export type QuoteSource = 'biquote' | 'finnhub' | 'twelvedata' | 'yahoo';

export const QUOTE_SOURCE_LABELS: Record<QuoteSource, string> = {
  biquote: 'Biquote',
  finnhub: 'Finnhub',
  twelvedata: 'Twelve Data',
  yahoo: 'Yahoo Finance',
};

/** Ordem de prioridade usada como desempate quando dois provedores
 *  retornam a mesma cotação com o mesmo timestamp. */
export const QUOTE_SOURCE_PRIORITY: QuoteSource[] = [
  'finnhub',
  'twelvedata',
  'yahoo',
  'biquote',
];

/**
 * Cotação normalizada de qualquer provedor. `mid` é o preço de
 * referência; `high`/`low` são a máxima/mínima do dia quando o
 * provedor as informa (para ticks de WebSocket sem esses campos,
 * valem o próprio preço do tick). A variação % NUNCA vem da fonte:
 * é sempre calculada a partir da abertura da barra de hoje.
 */
export interface UnifiedQuote {
  /** Símbolo interno do app (ex.: EURUSD, XAUUSD, DXY). */
  apiSymbol: string;
  mid: number;
  bid?: number;
  ask?: number;
  high: number;
  low: number;
  /** ISO 8601 UTC — critério de frescor entre provedores. */
  timestamp: string;
  source: QuoteSource;
  marketState?: 'open' | 'closed';
  stale?: boolean;
}

/** Barras diárias de um símbolo, já separadas em hoje e anterior. */
export interface DailyOhlc {
  today: OhlcBar | null;
  previous: OhlcBar | null;
}

/**
 * Visão consolidada de um ativo para a UI.
 * `quote` é a última cotação conhecida e NUNCA é apagada quando o
 * mercado fecha ou a conexão cai — apenas marcada como desatualizada.
 */
export interface AssetState {
  apiSymbol: string;
  displaySymbol: string;
  name: string;
  flags: string;
  decimals: number;
  /** Última cotação conhecida (qualquer provedor; nunca apagada). */
  quote: UnifiedQuote | null;
  /** De qual provedor veio a cotação exibida. null sem cotação. */
  quoteSource: QuoteSource | null;
  /** Barra diária aberta (isOpen=true): abertura, máxima e mínima do dia. */
  todayBar: OhlcBar | null;
  /** Barra fechada anterior (isOpen=false): só o close é exibido. */
  previousBar: OhlcBar | null;
  /** (mid − open de hoje) / open de hoje × 100. null sem abertura ou sem cotação. */
  changePercent: number | null;
  /** true quando a cotação está desatualizada (stale ou > 60 s sem tick). */
  isStale: boolean;
  /** true quando a API não retornou dados para o ativo. */
  unavailable: boolean;
  lastUpdatedAt: string | null;
}
