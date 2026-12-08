/**
 * Lista fixa dos 10 ativos iniciais, na ordem da especificação.
 * `apiSymbol` é o símbolo exato na Biquote (sem barra nem hífen) —
 * todos os 10 foram confirmados ao vivo em 2026-12-07.
 * `decimals` é a precisão de exibição do preço de cada instrumento.
 */

export interface AssetConfig {
  apiSymbol: string;
  displaySymbol: string;
  name: string;
  flags: string;
  decimals: number;
}

export const ASSETS: AssetConfig[] = [
  { apiSymbol: 'EURUSD', displaySymbol: 'EUR/USD', name: 'Euro / Dólar', flags: '🇪🇺🇺🇸', decimals: 5 },
  { apiSymbol: 'GBPUSD', displaySymbol: 'GBP/USD', name: 'Libra / Dólar', flags: '🇬🇧🇺🇸', decimals: 5 },
  { apiSymbol: 'USDJPY', displaySymbol: 'USD/JPY', name: 'Dólar / Iene', flags: '🇺🇸🇯🇵', decimals: 3 },
  { apiSymbol: 'USDCHF', displaySymbol: 'USD/CHF', name: 'Dólar / Franco suíço', flags: '🇺🇸🇨🇭', decimals: 5 },
  { apiSymbol: 'AUDUSD', displaySymbol: 'AUD/USD', name: 'Dólar australiano / Dólar', flags: '🇦🇺🇺🇸', decimals: 5 },
  { apiSymbol: 'USDCAD', displaySymbol: 'USD/CAD', name: 'Dólar / Dólar canadense', flags: '🇺🇸🇨🇦', decimals: 5 },
  { apiSymbol: 'NZDUSD', displaySymbol: 'NZD/USD', name: 'Dólar neozelandês / Dólar', flags: '🇳🇿🇺🇸', decimals: 5 },
  { apiSymbol: 'USDBRL', displaySymbol: 'USD/BRL', name: 'Dólar / Real', flags: '🇺🇸🇧🇷', decimals: 5 },
  { apiSymbol: 'XAUUSD', displaySymbol: 'XAU/USD', name: 'Ouro / Dólar', flags: '', decimals: 2 },
  { apiSymbol: 'DXY', displaySymbol: 'DXY', name: 'Índice do dólar', flags: '', decimals: 3 },
];

export const API_SYMBOLS: string[] = ASSETS.map((a) => a.apiSymbol);
