import { useEffect, useState } from 'react';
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
  PanelSection,
  Price,
  SelectorCount,
  SelectorPanel,
  SelectorRow,
  SelectorTitle,
  SpeedLabel,
  SpeedRow,
  Symbol,
  TickerBar,
  TickerWrap,
  Track,
  Unavailable,
} from './Ticker.styles';

/** Chave da escolha de pares do ticker, salva no navegador. */
const STORAGE_KEY = 'market-watch:ticker-assets';
/** Chave da última velocidade escolhida, salva no navegador. */
const SPEED_STORAGE_KEY = 'market-watch:ticker-speed';

function loadSpeed(): number {
  try {
    const raw = localStorage.getItem(SPEED_STORAGE_KEY);
    if (!raw) return 1;
    const value = Number.parseFloat(raw);
    return Number.isFinite(value) && value >= MIN_SPEED && value <= MAX_SPEED ? value : 1;
  } catch {
    return 1;
  }
}

function loadSelected(all: string[]): string[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return all;
    const saved = (JSON.parse(raw) as string[]).filter((s) => all.includes(s));
    return saved.length > 0 ? saved : all;
  } catch {
    return all;
  }
}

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
  const [speed, setSpeed] = useState(loadSpeed);
  const [paused, setPaused] = useState(false);
  const [panelOpen, setPanelOpen] = useState(false);
  const [selected, setSelected] = useState<string[]>(() =>
    loadSelected(assets.map((a) => a.apiSymbol)),
  );

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(selected));
    } catch {
      /* armazenamento indisponível: a escolha vale só nesta sessão */
    }
  }, [selected]);

  useEffect(() => {
    try {
      localStorage.setItem(SPEED_STORAGE_KEY, String(speed));
    } catch {
      /* armazenamento indisponível: a velocidade vale só nesta sessão */
    }
  }, [speed]);

  const slower = () => setSpeed((s) => Math.max(MIN_SPEED, s - SPEED_STEP));
  const faster = () => setSpeed((s) => Math.min(MAX_SPEED, s + SPEED_STEP));

  const toggleAsset = (apiSymbol: string) =>
    setSelected((current) => {
      if (current.includes(apiSymbol)) {
        // Manter ao menos 1 par na rolagem.
        if (current.length <= 1) return current;
        return current.filter((s) => s !== apiSymbol);
      }
      return [...current, apiSymbol];
    });

  // Respeita a ordem original da lista ao exibir os escolhidos.
  const visibleAssets = assets.filter((a) => selected.includes(a.apiSymbol));

  const renderItems = (ariaHidden: boolean) => (
    <Group aria-hidden={ariaHidden}>
      {visibleAssets.map((asset) => (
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
    <TickerWrap>
      <TickerBar role="marquee" aria-label="Cotações em tempo real">
        <Track $duration={BASE_DURATION_S / speed} $paused={paused}>
          {renderItems(false)}
          {renderItems(true)}
        </Track>
        <Controls aria-label="Controles da rolagem">
          <ControlButton
            type="button"
            onClick={() => setPanelOpen((o) => !o)}
            aria-label="Abrir controles da rolagem"
            aria-expanded={panelOpen}
            aria-pressed={panelOpen}
          >
            ☰
          </ControlButton>
        </Controls>
      </TickerBar>
      {panelOpen ? (
        <SelectorPanel aria-label="Controles da rolagem">
          <PanelSection>
            <SelectorTitle>Velocidade da rolagem</SelectorTitle>
            <SpeedRow>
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
            </SpeedRow>
          </PanelSection>
          <PanelSection>
            <SelectorTitle>Pares na rolagem do topo</SelectorTitle>
            {assets.map((asset) => (
              <SelectorRow key={asset.apiSymbol}>
                <input
                  type="checkbox"
                  checked={selected.includes(asset.apiSymbol)}
                  onChange={() => toggleAsset(asset.apiSymbol)}
                />
                {asset.flags ? <Flags>{asset.flags}</Flags> : null}
                <span>{asset.displaySymbol}</span>
              </SelectorRow>
            ))}
            <SelectorCount>
              {visibleAssets.length} de {assets.length} pares na rolagem
            </SelectorCount>
          </PanelSection>
        </SelectorPanel>
      ) : null}
    </TickerWrap>
  );
}
