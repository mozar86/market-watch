/**
 * Formatação de preços e percentuais. Nenhum dado é fabricado aqui:
 * valores ausentes retornam "—".
 */

/** Preço com a precisão do instrumento, separador de milhares pt-BR. */
export function formatPrice(value: number | null | undefined, decimals: number): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  return value.toLocaleString('pt-BR', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

/** Variação percentual com sinal, ex.: +0,42% / −0,03%. */
export function formatPercent(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  const sign = value > 0 ? '+' : '';
  return `${sign}${value.toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}%`;
}

/**
 * Variação percentual desde a abertura.
 * REGRA CRÍTICA: calculada a partir da abertura da barra diária aberta.
 * O campo `dayDiffPercent` da Biquote NÃO é usado — ele diverge
 * (ex.: EURUSD +0,4279% na API vs −0,034% calculado em 2026-12-07).
 */
export function changePercentFromOpen(
  mid: number | null | undefined,
  open: number | null | undefined,
): number | null {
  if (mid === null || mid === undefined || open === null || open === undefined || open === 0) {
    return null;
  }
  return ((mid - open) / open) * 100;
}

/** Horário da última cotação (HH:MM:SS, horário local do navegador). */
export function formatQuoteTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}
