import { MqttClient } from './mqtt';
import type { RoomLink, Unsubscribe } from './transport';

/**
 * Relay fallback for phones that can't connect directly.
 *
 * WebRTC needs a direct path between the phones. Mobile carriers (CGNAT) and some Wi-Fi networks
 * block that, and without a TURN server the guest then finds the host but never connects ("stuck on
 * connecting"). So every room also talks over public MQTT brokers: presence beacons tell peers who is
 * here, and messages go through the broker whenever there is no direct link to that peer (as soon as a
 * direct link exists, it is used instead).
 *
 * Relayed messages are end-to-end encrypted per pair of phones (ECDH P-256 → AES-GCM), so neither the
 * public broker nor anyone else who knows the room code can read anyone's secret views. Presence beacons
 * are not signed, so each peer's public key is pinned on first sight: a different key for the same peer
 * is only accepted once the pinned one has been silent for EXPIRE_MS (the phone really went away).
 * Otherwise anyone with the room code could announce their own key under another player's id and have
 * that player's private view encrypted to them, or send actions in their name. Messages over a direct
 * link are unchanged (compatible with older app versions).
 */
export interface Bus {
  subscribe(topic: string, handler: (topic: string, payload: string) => void): Unsubscribe;
  publish(topic: string, payload: string): void;
}

/** public brokers that answered from Iran (measured 2026-11); both are used, duplicates are dropped */
export const RELAY_BROKERS = ['wss://test.mosquitto.org:8081/mqtt', 'wss://broker.emqx.io:8084/mqtt'];

let pool: MqttClient[] | null = null;
/** shared broker connections (opened early by prewarm, reused by every room) */
export function relayBuses(): Bus[] {
  pool ??= RELAY_BROKERS.map((url) => new MqttClient(url));
  return pool;
}

const PREFIX = 'party-games-fa-v1/relay';
export const BEACON_MS = 3000;
export const EXPIRE_MS = 12_000;

const b64 = (buf: ArrayBuffer | Uint8Array) => {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s);
};
const unb64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

type Presence = { t: 'p'; id: string; k: string } | { t: 'b'; id: string };
interface Envelope {
  t: 'm';
  f: string;
  k: string;
  n: number;
  iv: string;
  c: string;
}

interface Peer {
  p2p: boolean;
  key: string | null;
  lastSeen: number;
  /** last time the pinned `key` itself was heard (a "bye" doesn't reset it, so it can't be forged away) */
  keySeen: number;
  joined: boolean;
  aes: Promise<CryptoKey> | null;
  aesFor: string | null;
  /** keeps relayed messages to/from this peer in order (encryption is async) */
  out: Promise<void>;
  in: Promise<void>;
}

export async function withRelayFallback(
  p2p: RoomLink,
  roomCode: string,
  buses: Bus[],
  opts: { now?: () => number; beaconMs?: number } = {},
): Promise<RoomLink> {
  const now = opts.now ?? Date.now;
  const self = p2p.selfId;
  const base = `${PREFIX}/${roomCode}`;
  const keys = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, false, ['deriveKey']);
  const myKey = b64(await crypto.subtle.exportKey('raw', keys.publicKey));
  const peers = new Map<string, Peer>();
  const dataCbs = new Set<(d: unknown, from: string) => void>();
  const joinCbs = new Set<(id: string) => void>();
  const leaveCbs = new Set<(id: string) => void>();
  const seen = new Map<string, number>();
  let counter = 0;
  let closed = false;

  const peer = (id: string) => {
    let p = peers.get(id);
    if (!p) {
      p = {
        p2p: false,
        key: null,
        lastSeen: 0,
        keySeen: 0,
        joined: false,
        aes: null,
        aesFor: null,
        out: Promise.resolve(),
        in: Promise.resolve(),
      };
      peers.set(id, p);
    }
    return p;
  };
  const relayUp = (p: Peer) => !!p.key && now() - p.lastSeen < EXPIRE_MS;
  /** may `k` be this peer's key? the pinned one, or any key once the pinned one has gone quiet */
  const keyOk = (p: Peer, k: string) => !p.key || p.key === k || now() - p.keySeen >= EXPIRE_MS;
  const isUp = (p: Peer) => p.p2p || relayUp(p);
  const sync = (id: string) => {
    const p = peers.get(id);
    if (!p) return;
    if (!p.joined && isUp(p)) {
      p.joined = true;
      joinCbs.forEach((cb) => cb(id));
    } else if (p.joined && !isUp(p)) {
      p.joined = false;
      leaveCbs.forEach((cb) => cb(id));
    }
  };
  const aesOf = (p: Peer, key: string) => {
    if (!p.aes || p.aesFor !== key) {
      p.aesFor = key;
      p.aes = crypto.subtle
        .importKey('raw', unb64(key), { name: 'ECDH', namedCurve: 'P-256' }, false, [])
        .then((pub) =>
          crypto.subtle.deriveKey(
            { name: 'ECDH', public: pub },
            keys.privateKey,
            { name: 'AES-GCM', length: 256 },
            false,
            ['encrypt', 'decrypt'],
          ),
        );
    }
    return p.aes;
  };

  const publishAll = (topic: string, payload: string) => buses.forEach((b) => b.publish(topic, payload));
  const beacon = () => {
    if (closed) return;
    publishAll(`${base}/p`, JSON.stringify({ t: 'p', id: self, k: myKey } satisfies Presence));
  };

  const relaySend = (to: string, data: unknown) => {
    const p = peer(to);
    const key = p.key;
    if (!key) return;
    const n = ++counter;
    p.out = p.out
      .then(async () => {
        const iv = crypto.getRandomValues(new Uint8Array(12));
        const c = await crypto.subtle.encrypt(
          { name: 'AES-GCM', iv },
          await aesOf(p, key),
          new TextEncoder().encode(JSON.stringify(data)),
        );
        if (closed) return;
        const env: Envelope = { t: 'm', f: self, k: myKey, n, iv: b64(iv), c: b64(c) };
        publishAll(`${base}/i/${to}`, JSON.stringify(env));
      })
      .catch(() => undefined);
  };

  const onPresence = (_t: string, raw: string) => {
    let msg: Presence;
    try {
      msg = JSON.parse(raw) as Presence;
    } catch {
      return;
    }
    if (!msg || typeof msg.id !== 'string' || msg.id === self) return;
    if (msg.t === 'b') {
      const p = peers.get(msg.id);
      if (p) {
        p.lastSeen = 0;
        sync(msg.id);
      }
      return;
    }
    if (msg.t !== 'p' || typeof msg.k !== 'string') return;
    const p = peer(msg.id);
    if (!keyOk(p, msg.k)) return; // someone else announcing a key for this peer: ignored
    const isNew = !relayUp(p);
    p.key = msg.k;
    p.lastSeen = now();
    p.keySeen = now();
    sync(msg.id);
    // someone new: answer right away instead of making them wait for our next beacon
    if (isNew) beacon();
  };

  const onInbox = (_t: string, raw: string) => {
    let env: Envelope;
    try {
      env = JSON.parse(raw) as Envelope;
    } catch {
      return;
    }
    if (!env || env.t !== 'm' || typeof env.f !== 'string' || env.f === self) return;
    const tag = `${env.f}:${env.k.slice(0, 16)}:${env.n}`;
    if (seen.has(tag)) return; // the same message from the other broker
    seen.set(tag, now());
    if (seen.size > 2000) for (const [k, t] of seen) if (now() - t > 60_000) seen.delete(k);
    const p = peer(env.f);
    if (typeof env.k !== 'string' || !keyOk(p, env.k)) return; // not this peer's key: not from them
    p.in = p.in
      .then(async () => {
        const plain = await crypto.subtle.decrypt(
          { name: 'AES-GCM', iv: unb64(env.iv) },
          await aesOf(p, env.k),
          unb64(env.c),
        );
        if (closed) return;
        // a message proves the sender is here (and gives us their key)
        p.key = env.k;
        p.lastSeen = now();
        p.keySeen = now();
        sync(env.f);
        const data = JSON.parse(new TextDecoder().decode(plain)) as unknown;
        dataCbs.forEach((cb) => cb(data, env.f));
      })
      .catch(() => undefined); // not for us / tampered: dropped
  };

  const subs: Unsubscribe[] = [
    ...buses.map((b) => b.subscribe(`${base}/p`, onPresence)),
    ...buses.map((b) => b.subscribe(`${base}/i/${self}`, onInbox)),
    p2p.onData((d, from) => dataCbs.forEach((cb) => cb(d, from))),
    p2p.onPeerJoin((id) => {
      peer(id).p2p = true;
      sync(id);
    }),
    p2p.onPeerLeave((id) => {
      const p = peers.get(id);
      if (!p) return;
      p.p2p = false;
      sync(id);
    }),
  ];
  const beaconMs = opts.beaconMs ?? BEACON_MS;
  const timer = setInterval(() => {
    beacon();
    for (const id of peers.keys()) sync(id); // expire peers that went quiet
  }, beaconMs);
  beacon();

  return {
    selfId: self,
    send(data, to) {
      if (to) {
        const p = peers.get(to);
        if (p && !p.p2p && relayUp(p)) relaySend(to, data);
        else p2p.send(data, to);
        return;
      }
      p2p.send(data);
      for (const [id, p] of peers) if (!p.p2p && relayUp(p)) relaySend(id, data);
    },
    onData(cb) {
      dataCbs.add(cb);
      return () => void dataCbs.delete(cb);
    },
    onPeerJoin(cb) {
      joinCbs.add(cb);
      // like Trystero's { replay: true }: tell late listeners who is already here
      for (const [id, p] of peers) if (p.joined) cb(id);
      return () => void joinCbs.delete(cb);
    },
    onPeerLeave(cb) {
      leaveCbs.add(cb);
      return () => void leaveCbs.delete(cb);
    },
    close() {
      if (closed) return;
      publishAll(`${base}/p`, JSON.stringify({ t: 'b', id: self } satisfies Presence));
      closed = true;
      clearInterval(timer);
      subs.forEach((u) => u());
      p2p.close();
    },
  };
}
