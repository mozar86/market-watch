import type { ConnectionStatus as ConnectionStatusType, MarketState } from '../../types/market';
import { Dot, StatusPill } from './ConnectionStatus.styles';

interface ConnectionStatusProps {
  status: ConnectionStatusType;
  marketState: MarketState;
  loading: boolean;
  loadError: string | null;
}

/**
 * Estado da conexão e do mercado, sempre visível abaixo do ticker.
 * Mercado fechado ou conexão caída nunca apagam dados: o texto deixa
 * claro que o que se vê é a última cotação conhecida.
 */
export function ConnectionStatus({ status, marketState, loading, loadError }: ConnectionStatusProps) {
  if (loading) {
    return (
      <StatusPill $tone="gray">
        <Dot $tone="gray" /> Conectando…
      </StatusPill>
    );
  }

  if (loadError) {
    return (
      <StatusPill $tone="red">
        <Dot $tone="red" /> Falha ao carregar cotações iniciais — tentando reconectar. Últimos dados preservados.
      </StatusPill>
    );
  }

  if (status === 'reconnecting') {
    return (
      <StatusPill $tone="amber">
        <Dot $tone="amber" /> Reconectando… Última cotação preservada.
      </StatusPill>
    );
  }

  if (status === 'disconnected') {
    return (
      <StatusPill $tone="red">
        <Dot $tone="red" /> Sem conexão — cotação desatualizada. Última cotação preservada.
      </StatusPill>
    );
  }

  if (marketState === 'closed') {
    return (
      <StatusPill $tone="amber">
        <Dot $tone="amber" /> Mercado fechado — última cotação conhecida. A variação exibida é do dia encerrado.
      </StatusPill>
    );
  }

  return (
    <StatusPill $tone="green">
      <Dot $tone="green" /> Ao vivo — mercado aberto
    </StatusPill>
  );
}
