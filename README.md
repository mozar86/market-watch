# Market Watch

Aplicação web de página única para acompanhamento visual de cotações
financeiras: uma faixa de ticker no topo (rolagem contínua) e uma grade
de cards com os dados do dia de cada ativo. Sem gráficos, sem login,
sem backend, sem plataforma de trading.

## Ativos

EUR/USD, GBP/USD, USD/JPY, USD/CHF, AUD/USD, USD/CAD, NZD/USD,
USD/BRL, XAU/USD (ouro) e DXY (índice do dólar).

## Tecnologias

- React 19 + TypeScript + Vite
- Styled Components (estilos em arquivos `.styles.ts` separados)
- @microsoft/signalr (tempo real, só quando a Biquote está habilitada)
- Várias fontes de dados com fallback por frescor (ver abaixo)

## Fontes de dados

Por símbolo vale a cotação com o **timestamp mais recente** entre as
fontes ativas; em empate, vale a ordem de prioridade. Uma fonte que
falha nunca derruba as outras. O nome das fontes **não é exibido
na tela** (decisão do usuário, 08/12/2026): nem nos cards nem no
rodapé. **Nenhuma das fontes é cotação oficial de bolsa nem
benchmark regulado** — todos os dados são indicativos.

| Prioridade | Provedor | Cobre os 10? | Chave? | Tempo real ou polling | Limites / ressalvas |
|---|---|---|---|---|---|
| 1 | **Finnhub** (https://finnhub.io/docs/api) | 9 de 10 — DXY **não confirmado** na documentação (indisponível aqui) | Sim — `VITE_FINNHUB_TOKEN` | WebSocket de trades + REST | Grátis: 60 chamadas/min. `/quote` é documentado para ações dos EUA; `/forex/candle` é Premium (pago) — com chave grátis deve retornar 403 e o adaptador trata como indisponível. Ouro via `OANDA:XAU_USD`. |
| 2 | **Twelve Data** (https://twelvedata.com/docs/market-data) | 9 de 10 — DXY **não confirmado** (indisponível aqui) | Sim — `VITE_TWELVEDATA_KEY` | REST, **só sob demanda** | Grátis: 8 créditos/min, 800/dia. Só é chamado quando as outras fontes falham para aquele símbolo — nunca em polling contínuo. Plano grátis sem uso comercial. |
| 3 | **Yahoo Finance** | 9 de 10 — **sem ouro à vista** (`XAUUSD=X` retorna 404, verificado) | Não | Polling a cada 30 s | **Sem API oficial** (endpoint público de chart; pode ser bloqueado ou mudar sem aviso). É a fonte ativa imediata quando não há chaves configuradas. |
| — | **Biquote** (https://api.biquote.io/docs/) | 10 de 10 (verificado) | Não | REST + SignalR | **SUSPENSA por decisão do usuário (2026-12-08).** O adaptador e o SignalR continuam no código, mas só voltam com `VITE_ENABLE_BIQUOTE=true`. Sem a flag, não é consultada nem aparece como fonte ativa. Dados indicativos de corretoras (ScoreCM / Broker 1). |
| — | **FXCM** | — | — | — | **NÃO é fonte.** Exige conta de trading; descartada antes por questões regulatórias (conta offshore, sem autorização da CVM para brasileiros). Não implementada. |

Sem nenhuma chave configurada, o app funciona só com o Yahoo: os
8 pares FX + DXY aparecem, e o ouro (XAU/USD) fica indisponível —
sem inventar substituto (o futuro GC=F é outro instrumento).

Detalhes por provedor:

- **Finnhub**: REST `/quote?symbol=OANDA:EUR_USD&token=...` e
  `/forex/candle?symbol=...&resolution=D&from=...&to=...&token=...`;
  WebSocket `wss://ws.finnhub.io?token=...` com
  `{"type":"subscribe","symbol":"OANDA:EUR_USD"}`.
- **Twelve Data**: REST `/quote?symbol=EUR/USD&apikey=...` e
  `/time_series?symbol=EUR/USD&interval=1day&outputsize=2&apikey=...`.
- **Yahoo Finance**: chart
  `query1.finance.yahoo.com/v8/finance/chart/{simbolo}?range=5d&interval=1d`
  (ex.: `EURUSD=X`, `BRL=X`, `DX-Y.NYB`).
- **Biquote** (suspensa): REST
  `GET https://biquote.io/api/latest?symbols=EURUSD&symbols=...`
  (parâmetro `symbols` repetido, obrigatório) e
  `GET https://biquote.io/api/{symbol}/ohlc?interval=1d&limit=2`;
  SignalR: hub `https://biquote.io/hubs/tick`, evento `ReceiveTick`,
  inscrição `Subscribe(string[])`, uma única conexão compartilhada,
  reconexão automática com backoff e re-inscrição após reconectar.
  Preço de referência: `mid`. `last` e `volume` são sempre 0 para
  FX/CFD e não são usados. Horário: `timestamp` (ISO), nunca `time`.

## Configuração das chaves

Copie `.env.example` para `.env` e preencha só as chaves que tiver:

```bash
cp .env.example .env
```

```dotenv
VITE_FINNHUB_TOKEN=sua_chave_finnhub
VITE_TWELVEDATA_KEY=sua_chave_twelvedata
VITE_ENABLE_BIQUOTE=false
```

O `.env` está no `.gitignore` e **nunca deve ser commitado**.

> ⚠️ **Atenção — chaves em site estático público:** as chaves
> `VITE_*` vão embutidas no JavaScript enviado ao navegador, então
> qualquer visitante do site pode copiá-las e usá-las. Isso vale
> para chaves grátis de Finnhub e Twelve Data. O caminho correto no
> futuro é um proxy/backend que guarda as chaves no servidor e só
> repassa as cotações ao navegador — nesta versão não há backend.

## Regras de cálculo (importante)

- **Variação % = (mid − abertura do dia) / abertura do dia.**
  A abertura vem da barra diária com `isOpen: true`.
- **Nunca usar o `dayDiffPercent` da API**: ele diverge da abertura
  do dia. Verificado em 2026-12-07: EURUSD marcava +0,4279% na API,
  enquanto o cálculo correto a partir da abertura era −0,034%.
- **Fechamento anterior** = `close` da barra fechada anterior
  (`isOpen: false`), identificado com a data. O fechamento do dia
  atual nunca é exibido antes de existir.
- Mercado fechado ou conexão caída: a última cotação é preservada,
  nunca zerada. A cotação é marcada como desatualizada após 60 s sem
  tick (`stale` ou `quoteAgeSeconds > 60`).

## Instalação e execução local

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # gera dist/
npm run preview  # serve o build de produção
```

Requisitos: Node.js 20+ e npm.

## Build e deploy (Render — Static Site)

- Build Command: `npm run build`
- Publish Directory: `dist`
- O arquivo `render.yaml` já configura o serviço; `public/_redirects`
  (`/* /index.html 200`) garante o fallback de rotas da SPA.

## Estrutura

```
src/
  components/Ticker/            faixa superior, rolagem infinita
  components/AssetCard/         card de cada ativo
  components/ConnectionStatus/  estado da conexão e do mercado
  services/marketData.ts        orquestrador multi-fonte (frescor)
  services/signalR.ts           conexão SignalR da Biquote (suspensa)
  services/providers/           adaptadores: biquote, finnhub,
                                twelvedata, yahoo + common
  hooks/useMarketData.ts        carga inicial + tempo real + estados
  config/assets.ts              os 10 ativos fixos
  types/market.ts               UnifiedQuote, QuoteSource, AssetState
  utils/formatters.ts           preço, % e horário
  styles/theme.ts               tokens de design
  styles/GlobalStyles.ts        estilos globais
  App.tsx
  main.tsx
```

## Limitações conhecidas

- **USDBRL fino na Biquote**: spread largo (ex.: bid 5,67240 /
  ask 5,71180 em 2026-12-07), pouca atualização (`tickVolume: 1` na
  barra do dia) — pode aparecer como "cotação desatualizada" com
  frequência. Não é erro da aplicação. (Na Biquote suspensa, isso
  só vale se ela for reabilitada.)
- A lista de 10 ativos é fixa e cada indisponibilidade é exibida no
  card, sem substituição silenciosa. Sem chaves, o ouro fica
  indisponível (só Finnhub e Twelve Data o cobrem aqui).
- O OHLC diário é uma janela rolante, não um arquivo histórico
  completo. No desempate do OHLC entre provedores vale a ordem de
  prioridade, pois as barras não trazem horário de atualização.
- A variação do dia é calculada a partir da abertura do dia (barra
  `isOpen`) do melhor OHLC disponível; fins de semana o Forex não
  cota e a última cotação é mantida com o aviso "Mercado fechado".
- Sem testes automatizados nesta primeira versão.
