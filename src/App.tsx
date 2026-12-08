import { AssetCard } from './components/AssetCard/AssetCard';
import { ConnectionStatus } from './components/ConnectionStatus/ConnectionStatus';
import { Ticker } from './components/Ticker/Ticker';
import { useMarketData } from './hooks/useMarketData';
import { Footer, Grid, HeaderRow, Loading, Main, Page, Subtitle, Title } from './App.styles';

/**
 * Market Watch — acompanhamento visual de cotações (multi-fonte).
 * Estrutura: ticker fixo no topo + grade de cards. Sem gráficos,
 * sem login, sem backend. Por símbolo vale o dado mais recente
 * entre as fontes ativas; o nome das fontes não é exibido na tela.
 */
export default function App() {
  const { assets, connectionStatus, marketState, loading, loadError } = useMarketData();
  const marketClosed = marketState === 'closed';

  return (
    <Page>
      <Ticker assets={assets} marketClosed={marketClosed} />
      <Main>
        <HeaderRow>
          <div>
            <Title>Market Watch</Title>
            <Subtitle>Forex, ouro e índice do dólar — dados indicativos</Subtitle>
          </div>
          <ConnectionStatus
            status={connectionStatus}
            marketState={marketState}
            loading={loading}
            loadError={loadError}
          />
        </HeaderRow>

        {loading && assets.every((a) => a.quote === null) ? (
          <Loading>Carregando cotações…</Loading>
        ) : (
          <Grid>
            {assets.map((asset) => (
              <AssetCard key={asset.apiSymbol} asset={asset} marketClosed={marketClosed} />
            ))}
          </Grid>
        )}
      </Main>
      <Footer>
        Dados indicativos — não são cotação oficial de bolsa nem benchmark regulado.
        A variação percentual é calculada a partir da abertura do dia; o fechamento
        exibido é sempre o do dia anterior, até o pregão atual encerrar.
      </Footer>
    </Page>
  );
}
