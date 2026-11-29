import { relayBuses, withRelayFallback } from './relay';
import { PeerTransport, type RoomLink } from './transport';

export type TrysteroStrategy = 'nostr' | 'mqtt' | 'torrent';

export interface TrysteroOptions {
  strategy: TrysteroStrategy;
  turn?: { urls: string; username?: string; credential?: string } | null;
}

const APP_ID = 'party-games-fa-v1';

/**
 * Nostr relays used for signalling. Trystero's default picks 5 of its 30 built-in relays from the app
 * id; for our id that set contained a dead relay (relay.nostr.com) and two that took 5+ s to answer
 * (measured 2026-11), so finding the host was slow and sometimes stalled. These are the healthiest,
 * fastest ones from the same measurement. Every phone must use the same list (peers only meet on a
 * shared relay); the first two are also in the old default set, so phones that haven't updated yet
 * still find updated ones.
 */
export const NOSTR_RELAYS = [
  'wss://fanfares.nostr1.com',
  'wss://relay.dwadziesciajeden.pl',
  'wss://nostr.azzamo.net',
  'wss://nostr-01.yakihonne.com',
  'wss://nostr.sathoarder.com',
  'wss://nostrelay.circum.space',
  'wss://relay.mostro.network',
  'wss://relay.primal.net',
];

const loadLib = (strategy: TrysteroStrategy) =>
  strategy === 'mqtt'
    ? import('@trystero-p2p/mqtt')
    : strategy === 'torrent'
      ? import('@trystero-p2p/torrent')
      : import('trystero');

function roomConfig(opts: TrysteroOptions) {
  return {
    appId: APP_ID,
    ...(opts.strategy === 'nostr' ? { relayConfig: { urls: NOSTR_RELAYS } } : {}),
    ...(opts.turn?.urls
      ? {
          turnConfig: [
            { urls: opts.turn.urls, username: opts.turn.username, credential: opts.turn.credential },
          ],
        }
      : {}),
  };
}

let warm: { key: string; leave: () => void } | null = null;

/**
 * Opens the signalling connections (relay sockets) ahead of time with a passive room that never
 * announces itself. Trystero shares relay sockets between rooms, so creating or joining a lobby later
 * reuses already-open connections instead of waiting 1–5 s for TLS handshakes to overseas relays.
 */
export async function prewarmTrystero(opts: TrysteroOptions): Promise<void> {
  const key = `${opts.strategy}|${opts.turn?.urls ?? ''}`;
  if (warm?.key === key) return;
  warm?.leave();
  warm = { key, leave: () => undefined };
  const mine = warm;
  try {
    const lib = await loadLib(opts.strategy);
    if (warm !== mine) return; // settings changed meanwhile
    const room = lib.joinRoom({ ...roomConfig(opts), passive: true }, 'warmup');
    mine.leave = () => void room.leave();
    relayBuses(); // open the fallback relay connections too
  } catch {
    if (warm === mine) warm = null;
  }
}

/**
 * Serverless WebRTC via Trystero. Signalling goes over public Nostr relays / MQTT brokers /
 * WebTorrent trackers (switchable in settings if one of them is filtered). Loaded lazily.
 * Phones that can't reach each other directly (mobile CGNAT, isolated Wi-Fi) talk through the
 * encrypted relay fallback (./relay.ts) instead of hanging on "connecting".
 */
export function trysteroLink(opts: TrysteroOptions) {
  return async (roomCode: string): Promise<RoomLink> => {
    const lib = await loadLib(opts.strategy);
    const room = lib.joinRoom(roomConfig(opts), `room-${roomCode}`);
    const action = room.makeAction<string>('pg');
    const self = await room.getSelf();
    const directLink: RoomLink = {
      selfId: self.peerId,
      send: (data, to) =>
        void action.send(JSON.stringify(data), { target: to ?? null }).catch(() => undefined),
      onData: (cb) =>
        action.onMessage((raw, ctx) => {
          try {
            cb(JSON.parse(raw), ctx.peerId);
          } catch {
            /* ignore garbage */
          }
        }),
      onPeerJoin: (cb) => room.onPeerJoin((c) => cb(c.peerId), { replay: true }),
      onPeerLeave: (cb) => room.onPeerLeave((c) => cb(c.peerId)),
      close: () => void room.leave(),
    };
    return withRelayFallback(directLink, roomCode, relayBuses());
  };
}

export class TrysteroTransport extends PeerTransport {
  constructor(opts: TrysteroOptions) {
    super(`trystero-${opts.strategy}`, trysteroLink(opts));
  }
}
