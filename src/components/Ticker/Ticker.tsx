import type { AssetState } from '../../types/market';
import { formatPercent, formatPrice } from '../../utils/formatters';
import {
  Change,
  ClosedTag,
  Flags,
  Group,
  Item,
  Price,
  Symbol,
  TickerBar,
  Track,
  Unavailable,
} from './Ticker.styles';

interface TickerProps {
  assets: AssetState[];
  marketClosed: boolean;
}

/**
 * Faixa superior permanente: rolagem contínua e infinita.
 * O loop é perfeito porque a lista é renderizada duas vezes
 * (dois grupos idênticos) e a animação desloca exatamente 50%.
 * A variação exibida é a calculada a partir da abertura do dia —
 * nunca o `dayDiffPercent` da API. Com o mercado fechado, a variação
 * não é apresentada como se estivesse em andamento: mostra "Fechado".
 */
export function Ticker({ assets, marketClosed }: TickerProps) {
  const renderItems = (ariaHidden: boolean) => (
    <Group aria-hidden={ariaHidden}>
      {assets.map((asset) => (
        <Item key={asset.apiSymbol}>
          {asset.flags ? <Flags>{asset.flags}</Flags> : null}
          <Symbol>{asset.displaySymbol}</Symbol>
          {asset.quote ? (
            <>
              <Price>{formatPrice(asset.quote.mid, asset.decimals)}</Price>
              {marketClosed ? (
                <ClosedTag>Fechado</ClosedTag>
              ) : (
                <Change $positive={asset.changePercent === null ? null : asset.changePercent >= 0}>
                  {formatPercent(asset.changePercent)}
                </Change>
              )}
            </>
          ) : (
            <Unavailable>Indisponível</Unavailable>
          )}
        </Item>
      ))}
    </Group>
  );

  return (
    <TickerBar role="marquee" aria-label="Cotações em tempo real">
      <Track>
        {renderItems(false)}
        {renderItems(true)}
      </Track>
    </TickerBar>
  );
}
