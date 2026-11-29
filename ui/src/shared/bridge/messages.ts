import type { Command, CoreMessage } from '../types';

export type { Command, CoreMessage };

/** Guards messages coming from the core, which arrive as untyped JSON. */
export function isCoreMessage(value: unknown): value is CoreMessage {
  if (!value || typeof value !== 'object') return false;
  const type = (value as { type?: unknown }).type;
  return type === 'state' || type === 'tick';
}

/** A transport moves commands to a core and messages back. */
export interface Transport {
  readonly isMock: boolean;
  send(cmd: Command): void;
  onMessage(listener: (msg: CoreMessage) => void): () => void;
}
