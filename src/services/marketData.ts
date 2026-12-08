import { QUOTE_SOURCE_PRIORITY } from '../types/market';
import type { DailyOhlc, QuoteSource, UnifiedQuote } from '../types/market';
import { biquoteProvider } from './providers/biquote';
import type { Provider as ProviderType } from './providers/common';
import { finnhubProvider } from './providers/finnhub';
import { twelvedataProvider } from './providers/twelvedata';
import { yahooProvider } from './providers/yahoo';

/**
 * Orquestrador multi-fonte. Ordem de prioridade: Finnhub, Twelve Data,
 * Yahoo Finance — e Biquote só se VITE_ENABLE_BIQUOTE=true (suspensa
 * por decisão do usuário; sem a flag não é consultada nem exibida).
 * Sem chave de Finnhub/Twelve Data, o app funciona só com o Yahoo.
 * Por símbolo vale a cotação com o timestamp mais recente; em empate,
 * a ordem de prioridade decide. Uma falha de um provedor nunca derruba
 * os outros (allSettled). O Twelve Data só é chamado sob demanda, para
 * os símbolos sem cotação nas outras fontes — nunca em polling
 * contínuo, porque o plano grátis tem só 800 créditos/dia.
 */

const PRIORITY_PROVIDERS: ProviderType[] = [
  finnhubProvider,
  yahooProvider,
  biquoteProvider,
];

function priorityOf(source: QuoteSource): number {
  const index = QUOTE_SOURCE_PRIORITY.indexOf(source);
  return index === -1 ? QUOTE_SOURCE_PRIORITY.length : index;
}

function isNewer(a: UnifiedQuote, b: UnifiedQuote | undefined): boolean {
  if (!b) return true;
  const aTime = new Date(a.timestamp).getTime();
  const bTime = new Date(b.timestamp).getTime();
  if (aTime !== bTime) return aTime > bTime;
  return priorityOf(a.source) < priorityOf(b.source);
}

function pickBest(quotes: UnifiedQuote[]): UnifiedQuote | undefined {
  let best: UnifiedQuote | undefined;
  for (const quote of quotes) {
    if (isNewer(quote, best)) best = quote;
  }
  return best;
}

/** Provedores habilitados, em ordem de prioridade (para o rodapé da UI). */
export function getActiveSources(): QuoteSource[] {
  const sources: QuoteSource[] = [];
  for (const provider of [biquoteProvider, finnhubProvider, twelvedataProvider, yahooProvider]) {
    if (provider.enabled) sources.push(provider.source);
  }
  return sources.sort((a, b) => priorityOf(a) - priorityOf(b));
}

/**
 * Melhor cotação por símbolo entre os provedores habilitados.
 * Twelve Data entra só para os símbolos que ficaram sem cotação.
 */
export async function fetchBestQuotes(symbols: string[]): Promise<Record<string, UnifiedQuote>> {
  const results = await Promise.allSettled(
    PRIORITY_PROVIDERS.filter((p) => p.enabled).map((p) => p.fetchQuotes(symbols)),
  );
  const allQuotes: UnifiedQuote[] = results.flatMap((r) =>
    r.status === 'fulfilled' ? r.value : [],
  );

  const best: Record<string, UnifiedQuote> = {};
  for (const symbol of symbols) {
    const winner = pickBest(allQuotes.filter((q) => q.apiSymbol === symbol));
    if (winner) best[symbol] = winner;
  }

  const missing = symbols.filter((s) => !best[s]);
  if (missing.length > 0 && twelvedataProvider.enabled) {
    try {
      const fallback = await twelvedataProvider.fetchQuotes(missing);
      for (const quote of fallback) {
        if (!best[quote.apiSymbol]) best[quote.apiSymbol] = quote;
      }
    } catch {
      // Fallback indisponível: os símbolos ficam sem cotação.
    }
  }

  return best;
}

/** Melhor OHLC diário de um símbolo (mesma regra de frescor). */
export async function fetchBestOhlc(symbol: string): Promise<DailyOhlc | null> {
  const results = await Promise.allSettled(
    PRIORITY_PROVIDERS.filter((p) => p.enabled).map((p) => p.fetchDailyOhlc(symbol)),
  );
  const candidates = results.flatMap((r) => (r.status === 'fulfilled' ? [r.value] : []));
  const withToday = candidates.filter(
    (c): c is DailyOhlc => c !== null && c.today !== null,
  );
  if (withToday.length > 0) {
    // Barra de hoje mais recente; desempate pela prioridade da fonte.
    // (O OHLC não carrega a fonte, então vale a primeira com barra de hoje
    // na ordem de prioridade dos provedores.)
    return withToday[0];
  }
  const any = candidates.find((c) => c !== null);
  if (any) return any;
  if (twelvedataProvider.enabled) {
    try {
      return await twelvedataProvider.fetchDailyOhlc(symbol);
    } catch {
      return null;
    }
  }
  return null;
}
