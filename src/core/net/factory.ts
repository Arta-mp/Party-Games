import type { Settings } from '@/app/settings';
import { BroadcastTransport } from './broadcast';
import { prewarmTrystero, TrysteroTransport } from './trystero';
import type { Transport } from './transport';

type NetSettings = Pick<Settings, 'transport' | 'turnUrl' | 'turnUser' | 'turnPass'>;

const turnOf = (s: NetSettings) =>
  s.turnUrl
    ? { urls: s.turnUrl, username: s.turnUser || undefined, credential: s.turnPass || undefined }
    : null;

export function createTransport(s: NetSettings): Transport {
  if (s.transport === 'broadcast') return new BroadcastTransport();
  return new TrysteroTransport({ strategy: s.transport, turn: turnOf(s) });
}

/** connect to the signalling network early so creating/joining a lobby is quick (no-op offline) */
export function prewarmTransport(s: NetSettings): void {
  if (s.transport === 'broadcast') return;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
  void prewarmTrystero({ strategy: s.transport, turn: turnOf(s) });
}
