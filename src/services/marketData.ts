import type { BiquoteTick, OhlcResponse } from '../types/market';

/**
 * Acesso REST à Biquote. Base oficial: https://biquote.io (sem chave).
 * Nenhum dado é fabricado: erros de rede/HTTP são propagados para o hook.
 */

const BASE_URL = 'https://biquote.io/api';

async function fetchJson<T>(url: string): Promise<T> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Biquote ${response.status} em ${url}`);
  }
  return (await response.json()) as T;
}

/**
 * Última cotação de vários símbolos em UMA chamada.
 * O parâmetro `symbols` é obrigatório e repetido (a forma com vírgula
 * não é suportada; sem ele a API retorna erro).
 */
export async function fetchLatest(symbols: string[]): Promise<Record<string, BiquoteTick>> {
  const query = symbols.map((s) => `symbols=${encodeURIComponent(s)}`).join('&');
  return fetchJson<Record<string, BiquoteTick>>(`${BASE_URL}/latest?${query}`);
}

/**
 * Barras diárias de um símbolo, da mais recente para a mais antiga.
 * `limit=2` basta: a barra aberta de hoje (isOpen=true) e a barra
 * fechada anterior (isOpen=false), cujo close é o fechamento anterior.
 */
export async function fetchDailyOhlc(symbol: string): Promise<OhlcResponse> {
  return fetchJson<OhlcResponse>(
    `${BASE_URL}/${encodeURIComponent(symbol)}/ohlc?interval=1d&limit=2`,
  );
}
