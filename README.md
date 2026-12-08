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
- @microsoft/signalr (tempo real)
- API Biquote (REST + SignalR), sem chave de API

## Fonte de dados

Biquote — https://api.biquote.io/docs/ — dados indicativos, sem chave,
CORS aberto. **Não são cotação oficial de bolsa nem benchmark regulado.**

- REST: `GET https://biquote.io/api/latest?symbols=EURUSD&symbols=...`
  (parâmetro `symbols` repetido, obrigatório) e
  `GET https://biquote.io/api/{symbol}/ohlc?interval=1d&limit=2`.
- SignalR: hub `https://biquote.io/hubs/tick`, evento `ReceiveTick`,
  inscrição `Subscribe(string[])`, uma única conexão compartilhada,
  reconexão automática com backoff e re-inscrição após reconectar.
- Preço de referência: `mid`. `last` e `volume` são sempre 0 para
  FX/CFD e não são usados. Horário: `timestamp` (ISO), nunca `time`.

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
  services/marketData.ts        REST (Biquote)
  services/signalR.ts           conexão SignalR compartilhada
  hooks/useMarketData.ts        carga inicial + ticks + estados
  config/assets.ts              os 10 ativos fixos
  types/market.ts               tipos a partir das respostas reais
  utils/formatters.ts           preço, % e horário
  styles/theme.ts               tokens de design
  styles/GlobalStyles.ts        estilos globais
  App.tsx
  main.tsx
```

## Limitações conhecidas

- **USDBRL fino**: spread largo (ex.: bid 5,67240 / ask 5,71180 em
  2026-12-07), pouca atualização (`tickVolume: 1` na barra do dia) —
  pode aparecer como "cotação desatualizada" com frequência. Não é
  erro da aplicação.
- A Biquote lista ~1.700 instrumentos, mas só ~280 cotam em um dado
  momento; a lista de 10 ativos é fixa e cada indisponibilidade é
  exibida no card, sem substituição silenciosa.
- O OHLC diário é uma janela rolante (até 500 barras em 1d), não um
  arquivo histórico completo.
- A variação do dia é calculada a partir da abertura da Biquote em
  UTC; fins de semana o Forex não cota e a última cotação é mantida
  com o aviso "Mercado fechado".
- Sem testes automatizados nesta primeira versão.
