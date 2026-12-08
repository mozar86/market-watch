import { useCallback, useEffect, useRef, useState } from 'react';
import { API_SYMBOLS, ASSETS } from '../config/assets';
import { fetchBestOhlc, fetchBestQuotes, getActiveSources } from '../services/marketData';
import { biquoteProvider } from '../services/providers/biquote';
import { startFinnhubStream, stopFinnhubStream } from '../services/providers/finnhub';
import { yahooProvider } from '../services/providers/yahoo';
import { startSignalR, stopSignalR, toUnifiedQuote } from '../services/signalR';
import { QUOTE_SOURCE_PRIORITY } from '../types/market';
import type {
  AssetState,
  ConnectionStatus,
  MarketState,
  QuoteSource,
  UnifiedQuote,
} from '../types/market';
import { changePercentFromOpen } from '../utils/formatters';

/** Acima de 60 s sem tick, a cotação é considerada desatualizada. */
const STALE_AFTER_MS = 60_000;
/** Intervalo do polling de fallback do Yahoo (sem streaming). */
const YAHOO_POLL_MS = 30_000;

function initialAssets(): AssetState[] {
  return ASSETS.map((a) => ({
    apiSymbol: a.apiSymbol,
    displaySymbol: a.displaySymbol,
    name: a.name,
    flags: a.flags,
    decimals: a.decimals,
    quote: null,
    quoteSource: null,
    todayBar: null,
    previousBar: null,
    changePercent: null,
    isStale: false,
    unavailable: false,
    lastUpdatedAt: null,
  }));
}

function priorityOf(source: QuoteSource): number {
  const index = QUOTE_SOURCE_PRIORITY.indexOf(source);
  return index === -1 ? QUOTE_SOURCE_PRIORITY.length : index;
}

/**
 * Regra de frescor: vale a cotação com o timestamp mais recente;
 * em empate, a ordem de prioridade (Biquote > Finnhub > Twelve Data > Yahoo).
 * Um tick mais antigo nunca sobrescreve a cotação atual.
 */
function isQuoteNewer(next: UnifiedQuote, current: UnifiedQuote | null): boolean {
  if (!current) return true;
  const nextTime = new Date(next.timestamp).getTime();
  const currentTime = new Date(current.timestamp).getTime();
  if (nextTime !== currentTime) return nextTime > currentTime;
  return priorityOf(next.source) < priorityOf(current.source);
}

function withQuote(prev: AssetState, quote: UnifiedQuote): AssetState {
  const changePercent = changePercentFromOpen(quote.mid, prev.todayBar?.open);
  // A máxima/mínima do dia do tick acompanham a barra aberta.
  const todayBar =
    prev.todayBar && Number.isFinite(quote.high) && Number.isFinite(quote.low)
      ? {
          ...prev.todayBar,
          high: Math.max(prev.todayBar.high, quote.high),
          low: Math.min(prev.todayBar.low, quote.low),
        }
      : prev.todayBar;
  const ageMs = Date.now() - new Date(quote.timestamp).getTime();
  return {
    ...prev,
    quote,
    quoteSource: quote.source,
    todayBar,
    changePercent,
    isStale: quote.stale === true || ageMs > STALE_AFTER_MS,
    unavailable: false,
    lastUpdatedAt: quote.timestamp,
  };
}

export interface MarketData {
  assets: AssetState[];
  connectionStatus: ConnectionStatus;
  marketState: MarketState;
  loading: boolean;
  loadError: string | null;
  activeSources: QuoteSource[];
}

export function useMarketData(): MarketData {
  const [assets, setAssets] = useState<AssetState[]>(initialAssets);
  const [connectionStatus, setConnectionStatus] = useState<ConnectionStatus>('connecting');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const mountedRef = useRef(true);
  const retryTimerRef = useRef<number | null>(null);
  const finnhubRetryRef = useRef<number | null>(null);
  /** Fontes ao vivo conectadas no momento (Biquote SignalR e/ou Finnhub WS). */
  const liveSourcesRef = useRef(new Set<string>());

  const refreshStatus = useCallback(() => {
    if (!mountedRef.current) return;
    setConnectionStatus(liveSourcesRef.current.size > 0 ? 'connected' : 'disconnected');
  }, []);

  /** Aplica uma cotação só se for mais recente que a atual do ativo. */
  const applyQuote = useCallback((quote: UnifiedQuote) => {
    if (!mountedRef.current) return;
    setAssets((prev) =>
      prev.map((asset) => {
        if (asset.apiSymbol !== quote.apiSymbol) return asset;
        if (!isQuoteNewer(quote, asset.quote)) return asset;
        return withQuote(asset, quote);
      }),
    );
  }, []);

  // Carga inicial via orquestrador multi-fonte: melhor cotação + OHLC
  // diário de cada ativo. Os dados carregados aqui são a "última
  // cotação conhecida" e nunca são apagados por fechamento de mercado
  // ou queda de conexão.
  const loadInitial = useCallback(async () => {
    try {
      const [best, ohlcResults] = await Promise.all([
        fetchBestQuotes(API_SYMBOLS),
        Promise.allSettled(API_SYMBOLS.map((s) => fetchBestOhlc(s))),
      ]);
      if (!mountedRef.current) return;

      setAssets((prev) =>
        prev.map((asset, i) => {
          const quote = best[asset.apiSymbol] ?? null;
          const ohlc = ohlcResults[i];
          const { today, previous } =
            ohlc.status === 'fulfilled' && ohlc.value
              ? ohlc.value
              : { today: null, previous: null };
          const base: AssetState = { ...asset, todayBar: today, previousBar: previous };
          if (!quote) return { ...base, unavailable: true };
          return withQuote(base, quote);
        }),
      );
      setLoadError(null);
    } catch (err) {
      if (!mountedRef.current) return;
      setLoadError(err instanceof Error ? err.message : 'Falha ao carregar cotações.');
    } finally {
      if (mountedRef.current) setLoading(false);
    }
  }, [refreshStatus]);

  // Conexão SignalR da Biquote (única, compartilhada). Em caso de falha
  // no start, tenta novamente em 10 s — sem apagar os dados já carregados.
  const connectSignalR = useCallback(async () => {
    try {
      await startSignalR(API_SYMBOLS, {
        onTick: (tick) => {
          if (!mountedRef.current) return;
          liveSourcesRef.current.add('biquote');
          refreshStatus();
          applyQuote(toUnifiedQuote(tick));
        },
        onReconnecting: () => {
          if (mountedRef.current) setConnectionStatus('reconnecting');
        },
        onReconnected: () => {
          if (!mountedRef.current) return;
          liveSourcesRef.current.add('biquote');
          refreshStatus();
        },
        onClosed: () => {
          liveSourcesRef.current.delete('biquote');
          refreshStatus();
        },
      });
      if (mountedRef.current) {
        liveSourcesRef.current.add('biquote');
        refreshStatus();
      }
    } catch {
      if (!mountedRef.current) return;
      refreshStatus();
      retryTimerRef.current = window.setTimeout(() => {
        void connectSignalR();
      }, 10_000);
    }
  }, [applyQuote, refreshStatus]);

  // WebSocket do Finnhub (só com chave). Mesma regra de frescor dos ticks.
  const connectFinnhub = useCallback(() => {
    startFinnhubStream(API_SYMBOLS, {
      onQuote: (quote) => {
        if (!mountedRef.current) return;
        liveSourcesRef.current.add('finnhub');
        refreshStatus();
        applyQuote(quote);
      },
      onOpen: () => {
        liveSourcesRef.current.add('finnhub');
        refreshStatus();
      },
      onClose: () => {
        liveSourcesRef.current.delete('finnhub');
        refreshStatus();
        if (!mountedRef.current) return;
        finnhubRetryRef.current = window.setTimeout(() => {
          connectFinnhub();
        }, 10_000);
      },
    });
  }, [applyQuote, refreshStatus]);

  useEffect(() => {
    mountedRef.current = true;
    void loadInitial();
    // Biquote suspensa por padrão: SignalR só conecta com
    // VITE_ENABLE_BIQUOTE=true.
    if (biquoteProvider.enabled) void connectSignalR();
    connectFinnhub();
    return () => {
      mountedRef.current = false;
      if (retryTimerRef.current !== null) window.clearTimeout(retryTimerRef.current);
      if (finnhubRetryRef.current !== null) window.clearTimeout(finnhubRetryRef.current);
      void stopSignalR();
      stopFinnhubStream();
    };
  }, [loadInitial, connectSignalR, connectFinnhub]);

  // Polling do Yahoo a cada 30 s (sem streaming). É o canal ao vivo
  // imediato quando não há chave de Finnhub/Twelve Data nem Biquote.
  // Só substitui a cotação atual se for mais recente que ela.
  useEffect(() => {
    if (!yahooProvider.enabled) return undefined;
    const pollYahoo = () => {
      void yahooProvider
        .fetchQuotes(API_SYMBOLS)
        .then((quotes) => {
          if (!mountedRef.current) return;
          if (quotes.length > 0) {
            liveSourcesRef.current.add('yahoo');
            refreshStatus();
          }
          for (const quote of quotes) applyQuote(quote);
        })
        .catch(() => {
          // Yahoo indisponível: mantém a última cotação conhecida.
          liveSourcesRef.current.delete('yahoo');
          refreshStatus();
        });
    };
    pollYahoo();
    const timer = window.setInterval(pollYahoo, YAHOO_POLL_MS);
    return () => window.clearInterval(timer);
  }, [applyQuote, refreshStatus]);

  // Marca cotações como desatualizadas quando passam de 60 s sem tick.
  useEffect(() => {
    const timer = window.setInterval(() => {
      const now = Date.now();
      setAssets((prev) =>
        prev.map((asset) => {
          if (!asset.quote || !asset.lastUpdatedAt || asset.isStale) return asset;
          const ageMs = now - new Date(asset.lastUpdatedAt).getTime();
          return ageMs > STALE_AFTER_MS ? { ...asset, isStale: true } : asset;
        }),
      );
    }, 10_000);
    return () => window.clearInterval(timer);
  }, []);

  const quotes = assets.map((a) => a.quote).filter((q): q is UnifiedQuote => q !== null);
  const states = quotes
    .map((q) => q.marketState)
    .filter((s): s is 'open' | 'closed' => s !== undefined);
  const marketState: MarketState =
    quotes.length === 0 || states.length === 0
      ? 'unknown'
      : states.every((s) => s === 'closed')
        ? 'closed'
        : 'open';

  return {
    assets,
    connectionStatus,
    marketState,
    loading,
    loadError,
    activeSources: getActiveSources(),
  };
}
