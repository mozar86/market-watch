import { QUOTE_SOURCE_LABELS } from '../../types/market';
import type { AssetState } from '../../types/market';
import { formatPercent, formatPrice, formatQuoteTime } from '../../utils/formatters';
import {
  Card,
  ChangeBadge,
  Flags,
  Footer,
  Header,
  Label,
  Name,
  Price,
  PriceRow,
  Row,
  Rows,
  StaleNote,
  SymbolLine,
  Title,
  UnavailableNote,
  Value,
} from './AssetCard.styles';

interface AssetCardProps {
  asset: AssetState;
  marketClosed: boolean;
}

function formatDay(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
}

/**
 * Card de um ativo. O fechamento do dia atual NUNCA é exibido:
 * o que aparece é o fechamento anterior, identificado com a data
 * da barra fechada. A variação é (mid − abertura de hoje) / abertura.
 * Com o mercado fechado, a variação é rotulada como do dia encerrado.
 */
export function AssetCard({ asset, marketClosed }: AssetCardProps) {
  const { quote, todayBar, previousBar } = asset;
  const positive = asset.changePercent === null ? null : asset.changePercent >= 0;

  return (
    <Card>
      <Header>
        <Title>
          <Name>
            {asset.name} {asset.flags ? <Flags>{asset.flags}</Flags> : null}
          </Name>
          <SymbolLine>{asset.displaySymbol}</SymbolLine>
        </Title>
        <ChangeBadge $positive={positive} title={marketClosed ? 'Variação do dia encerrado' : 'Variação desde a abertura'}>
          {formatPercent(asset.changePercent)}
        </ChangeBadge>
      </Header>

      {asset.unavailable || !quote ? (
        <UnavailableNote>Ativo indisponível no momento — sem cotação nas fontes ativas.</UnavailableNote>
      ) : (
        <>
          <PriceRow>
            <Price>{formatPrice(quote.mid, asset.decimals)}</Price>
          </PriceRow>
          <Rows>
            <Row>
              <Label>Abertura</Label>
              <Value>{formatPrice(todayBar?.open, asset.decimals)}</Value>
            </Row>
            <Row>
              <Label>Máxima do dia</Label>
              <Value>{formatPrice(todayBar?.high, asset.decimals)}</Value>
            </Row>
            <Row>
              <Label>Mínima do dia</Label>
              <Value>{formatPrice(todayBar?.low, asset.decimals)}</Value>
            </Row>
            <Row>
              <Label>
                Fechamento anterior
                {previousBar ? ` (${formatDay(previousBar.openTime)})` : ''}
              </Label>
              <Value>{formatPrice(previousBar?.close, asset.decimals)}</Value>
            </Row>
          </Rows>
        </>
      )}

      <Footer>
        {asset.unavailable || !quote ? (
          'Sem dados — a cotação será exibida quando voltar a ser publicada.'
        ) : asset.isStale ? (
          <StaleNote>
            Cotação desatualizada · última atualização {formatQuoteTime(asset.lastUpdatedAt)}
          </StaleNote>
        ) : marketClosed ? (
          <>Mercado fechado · última cotação {formatQuoteTime(asset.lastUpdatedAt)}</>
        ) : (
          <>Atualizado às {formatQuoteTime(asset.lastUpdatedAt)}</>
        )}
        {quote && asset.quoteSource ? (
          <> · Fonte: {QUOTE_SOURCE_LABELS[asset.quoteSource]}</>
        ) : null}
      </Footer>
    </Card>
  );
}
