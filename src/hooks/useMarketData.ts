import { useCallback, useEffect, useRef, useState } from 'react';
import { API_SYMBOLS, ASSETS } from '../config/assets';
import { fetchDailyOhlc, fetchLatest } from '../services/marketData';
import { startSignalR, stopSignalR } from '../services/signalR';
import type { AssetState, BiquoteTick, ConnectionStatus, MarketState, OhlcBar } from '../types/market';
import { changePercentFromOpen } from '../utils/formatters';

/** Acima de 60 s sem tick, a cotação é considerada desatualizada. */
const STALE_AFTER_MS = 60_000;

function initialAssets(): AssetState[] {
  return ASSETS.map((a) => ({
    apiSymbol: a.apiSymbol,
    displaySymbol: a.displaySymbol,
    name: a.name,
    flags: a.flags,
    decimals: a.decimals,
    quote: null,
    todayBar: null,
    previousBar: null,
    changePercent: null,
    isStale: false,
    unavailable: false,
    lastUpdatedAt: null,
  }));
}

function splitBars(bars: OhlcBar[]): { today: OhlcBar | null; previous: OhlcBar | null } {
  return {
    today: bars.find((b) => b.isOpen) ?? null,
    previous: bars.find((b) => !b.isOpen) ?? null,
  };
}

function withQuote(prev: AssetState, quote: BiquoteTick): AssetState {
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
  return {
    ...prev,
    quote,
    todayBar,
    changePercent,
    isStale: quote.stale || quote.quoteAgeSeconds > 60,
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
}

export function useMarketData(): MarketData {
  const [assets, setAssets] = useState<AssetState[]>(initialAssets);
  const [connectionStatus, setConnectionStatus] = useState<ConnectionStatus>('connecting');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const mountedRef = useRef(true);
  const retryTimerRef = useRef<number | null>(null);

  // Carga inicial REST: última cotação + OHLC diário de cada ativo.
  // Os dados carregados aqui são a "última cotação conhecida" e nunca
  // são apagados por fechamento de mercado ou queda de conexão.
  const loadInitial = useCallback(async () => {
    try {
      const [latest, ohlcResults] = await Promise.all([
        fetchLatest(API_SYMBOLS),
        Promise.allSettled(API_SYMBOLS.map((s) => fetchDailyOhlc(s))),
      ]);
      if (!mountedRef.current) return;

      setAssets((prev) =>
        prev.map((asset, i) => {
          const quote = latest[asset.apiSymbol] ?? null;
          const ohlc = ohlcResults[i];
          const { today, previous } =
            ohlc.status === 'fulfilled' ? splitBars(ohlc.value.bars) : { today: null, previous: null };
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
  }, []);

  // Conexão SignalR (única, compartilhada). Em caso de falha no start,
  // tenta novamente em 10 s — sem apagar os dados REST já carregados.
  const connectSignalR = useCallback(async () => {
    try {
      await startSignalR(API_SYMBOLS, {
        onTick: (tick) => {
          if (!mountedRef.current) return;
          setAssets((prev) =>
            prev.map((asset) => (asset.apiSymbol === tick.symbol ? withQuote(asset, tick) : asset)),
          );
          setConnectionStatus('connected');
        },
        onReconnecting: () => {
          if (mountedRef.current) setConnectionStatus('reconnecting');
        },
        onReconnected: () => {
          if (mountedRef.current) setConnectionStatus('connected');
        },
        onClosed: () => {
          if (mountedRef.current) setConnectionStatus('disconnected');
        },
      });
      if (mountedRef.current) setConnectionStatus('connected');
    } catch {
      if (!mountedRef.current) return;
      setConnectionStatus('disconnected');
      retryTimerRef.current = window.setTimeout(() => {
        void connectSignalR();
      }, 10_000);
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    void loadInitial();
    void connectSignalR();
    return () => {
      mountedRef.current = false;
      if (retryTimerRef.current !== null) window.clearTimeout(retryTimerRef.current);
      void stopSignalR();
    };
  }, [loadInitial, connectSignalR]);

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

  const quotes = assets.map((a) => a.quote).filter((q): q is BiquoteTick => q !== null);
  const marketState: MarketState =
    quotes.length === 0 ? 'unknown' : quotes.every((q) => q.marketState === 'closed') ? 'closed' : 'open';

  return { assets, connectionStatus, marketState, loading, loadError };
}
