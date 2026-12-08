import { useState } from 'react';
import type { AssetState } from '../../types/market';
import { formatPercent, formatPrice } from '../../utils/formatters';
import {
  Change,
  ClosedTag,
  ControlButton,
  Controls,
  Flags,
  Group,
  Item,
  Price,
  SpeedLabel,
  Symbol,
  TickerBar,
  Track,
  Unavailable,
} from './Ticker.styles';

/** Duração base da volta completa (60 s) na velocidade 1×. */
const BASE_DURATION_S = 60;
const MIN_SPEED = 0.5;
const MAX_SPEED = 3;
const SPEED_STEP = 0.5;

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
  const [speed, setSpeed] = useState(1);
  const [paused, setPaused] = useState(false);

  const slower = () => setSpeed((s) => Math.max(MIN_SPEED, s - SPEED_STEP));
  const faster = () => setSpeed((s) => Math.min(MAX_SPEED, s + SPEED_STEP));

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
      <Track $duration={BASE_DURATION_S / speed} $paused={paused}>
        {renderItems(false)}
        {renderItems(true)}
      </Track>
      <Controls aria-label="Controles da rolagem">
        <ControlButton type="button" onClick={slower} disabled={speed <= MIN_SPEED} aria-label="Diminuir velocidade da rolagem">
          −
        </ControlButton>
        <SpeedLabel aria-live="polite">{speed.toFixed(1).replace('.', ',')}×</SpeedLabel>
        <ControlButton type="button" onClick={faster} disabled={speed >= MAX_SPEED} aria-label="Aumentar velocidade da rolagem">
          +
        </ControlButton>
        <ControlButton
          type="button"
          onClick={() => setPaused((p) => !p)}
          aria-label={paused ? 'Retomar rolagem' : 'Paralisar rolagem'}
          aria-pressed={paused}
        >
          {paused ? '▶' : '⏸'}
        </ControlButton>
      </Controls>
    </TickerBar>
  );
}
