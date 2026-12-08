import { HubConnectionBuilder, LogLevel } from '@microsoft/signalr';
import type { HubConnection } from '@microsoft/signalr';
import type { BiquoteTick } from '../types/market';
import { toUnifiedQuote } from './providers/biquote';

export { toUnifiedQuote };

/**
 * Uma única conexão SignalR compartilhada para todos os ativos.
 * Hub: https://biquote.io/hubs/tick — evento ReceiveTick, inscrição Subscribe.
 * Reconexão automática com backoff; as inscrições NÃO sobrevivem à
 * reconexão (documentação da Biquote), por isso são refeitas em
 * onreconnected. A conexão nunca apaga dados: só entrega ticks.
 */

const HUB_URL = 'https://biquote.io/hubs/tick';

export type SignalRCallbacks = {
  onTick: (tick: BiquoteTick) => void;
  onReconnecting: () => void;
  onReconnected: () => void;
  onClosed: () => void;
};

let connection: HubConnection | null = null;
let subscribedSymbols: string[] = [];

export async function startSignalR(
  symbols: string[],
  callbacks: SignalRCallbacks,
): Promise<void> {
  if (connection) {
    await subscribe(symbols);
    return;
  }

  subscribedSymbols = [...symbols];

  connection = new HubConnectionBuilder()
    .withUrl(HUB_URL)
    .withAutomaticReconnect([0, 2000, 5000, 10000, 30000])
    .configureLogging(LogLevel.Warning)
    .build();

  connection.on('ReceiveTick', (tick: BiquoteTick) => {
    if (tick && typeof tick.mid === 'number') {
      callbacks.onTick(tick);
    }
  });

  connection.onreconnecting(() => {
    callbacks.onReconnecting();
  });

  connection.onreconnected(async () => {
    callbacks.onReconnected();
    // Inscrições não sobrevivem à reconexão: re-inscrever.
    try {
      await connection?.invoke('Subscribe', subscribedSymbols);
    } catch {
      // A próxima tentativa de reconexão do SignalR cuidará disso.
    }
  });

  connection.onclose(() => {
    callbacks.onClosed();
  });

  await connection.start();
  await connection.invoke('Subscribe', subscribedSymbols);
}

export async function subscribe(symbols: string[]): Promise<void> {
  subscribedSymbols = [...symbols];
  if (connection) {
    await connection.invoke('Subscribe', symbols);
  }
}

export async function unsubscribe(symbols: string[]): Promise<void> {
  subscribedSymbols = subscribedSymbols.filter((s) => !symbols.includes(s));
  if (connection) {
    await connection.invoke('Unsubscribe', symbols);
  }
}

export async function stopSignalR(): Promise<void> {
  if (connection) {
    try {
      await connection.stop();
    } finally {
      connection = null;
      subscribedSymbols = [];
    }
  }
}
