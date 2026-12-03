import { afterEach, describe, expect, it, vi } from 'vitest';
import { loadGame } from '@/games/registry';
import { ClientSession, transportLink, type ClientState } from '@/core/lobby/client';
import { HostSession } from '@/core/lobby/host';
import { withRelayFallback, type Bus } from './relay';
import { PeerTransport, type RoomLink } from './transport';

/** an in-memory MQTT-like broker; records every payload so tests can inspect what the broker saw */
class MemBus implements Bus {
  subs = new Map<string, Set<(t: string, p: string) => void>>();
  log: string[] = [];
  subscribe(topic: string, h: (t: string, p: string) => void) {
    const s = this.subs.get(topic) ?? new Set();
    s.add(h);
    this.subs.set(topic, s);
    return () => void s.delete(h);
  }
  publish(topic: string, payload: string) {
    this.log.push(payload);
    const hs = [...(this.subs.get(topic) ?? [])];
    queueMicrotask(() => hs.forEach((h) => h(topic, payload)));
  }
}

/** a direct (WebRTC) link that never connects: the CGNAT case */
function deadDirect(id: string): RoomLink {
  return {
    selfId: id,
    send: () => undefined,
    onData: () => () => undefined,
    onPeerJoin: () => () => undefined,
    onPeerLeave: () => () => undefined,
    close: () => undefined,
  };
}

async function settle(ms = 30) {
  await new Promise((r) => setTimeout(r, ms));
}

afterEach(() => vi.useRealTimers());

describe('relay fallback (phones that cannot connect directly)', () => {
  it('peers find each other and exchange messages in order, encrypted, without duplicates', async () => {
    const buses = [new MemBus(), new MemBus()]; // two brokers: every message arrives twice
    const a = await withRelayFallback(deadDirect('A'), 'K7QM', buses);
    const b = await withRelayFallback(deadDirect('B'), 'K7QM', buses);
    const joinedA: string[] = [];
    const joinedB: string[] = [];
    a.onPeerJoin((id) => joinedA.push(id));
    b.onPeerJoin((id) => joinedB.push(id));
    await settle();
    expect(joinedA).toEqual(['B']);
    expect(joinedB).toEqual(['A']);

    const got: unknown[] = [];
    b.onData((d, from) => got.push([from, d]));
    for (let i = 0; i < 20; i++) a.send({ secret: `role-${i}` }, 'B');
    a.send({ to: 'everyone' });
    await settle(80);
    expect(got).toEqual([
      ...Array.from({ length: 20 }, (_, i) => ['A', { secret: `role-${i}` }]),
      ['A', { to: 'everyone' }],
    ]);
    // the public broker never sees a secret in the clear
    for (const bus of buses) expect(bus.log.join('\n')).not.toContain('role-');
    a.close();
    b.close();
  });

  it('only the addressee can read a relayed message', async () => {
    const bus = new MemBus();
    const a = await withRelayFallback(deadDirect('A'), 'ROOM', [bus]);
    const b = await withRelayFallback(deadDirect('B'), 'ROOM', [bus]);
    const c = await withRelayFallback(deadDirect('C'), 'ROOM', [bus]);
    await settle();
    const atC: unknown[] = [];
    c.onData((d) => atC.push(d));
    // an eavesdropper replays A→B's envelope into C's inbox: C can't decrypt it
    bus.subscribe('party-games-fa-v1/relay/ROOM/i/B', (_t, p) =>
      bus.publish('party-games-fa-v1/relay/ROOM/i/C', p),
    );
    a.send({ secret: 'for B only' }, 'B');
    await settle(60);
    expect(atC).toEqual([]);
    [a, b, c].forEach((l) => l.close());
  });

  it('an impostor announcing its own key under a player id can neither read nor act for that player', async () => {
    const bus = new MemBus();
    const a = await withRelayFallback(deadDirect('A'), 'ROOM', [bus]);
    const b = await withRelayFallback(deadDirect('B'), 'ROOM', [bus]);
    await settle();
    // someone who knows the room code joins as "B" with a key of their own, and even forges B's bye
    const mallory = await withRelayFallback(deadDirect('B'), 'ROOM', [bus]);
    bus.publish('party-games-fa-v1/relay/ROOM/p', JSON.stringify({ t: 'b', id: 'B' }));
    // the forged bye only makes A think B stepped away until B's next beacon (at most BEACON_MS)
    await settle(3300);
    const atB: unknown[] = [];
    const atMallory: unknown[] = [];
    const atA: unknown[] = [];
    b.onData((d) => atB.push(d));
    mallory.onData((d) => atMallory.push(d));
    a.onData((d, from) => atA.push([from, d]));
    a.send({ role: 'secret for B' }, 'B');
    mallory.send({ type: 'vote', target: 'A' }, 'A');
    await settle(80);
    expect(atB).toEqual([{ role: 'secret for B' }]);
    expect(atMallory).toEqual([]);
    expect(atA).toEqual([]);
    [a, b, mallory].forEach((l) => l.close());
  });

  it('a peer that leaves is reported gone; a quiet one expires', async () => {
    const bus = new MemBus();
    let t = 1_000_000;
    const now = () => t;
    const a = await withRelayFallback(deadDirect('A'), 'R', [bus], { now, beaconMs: 50 });
    const b = await withRelayFallback(deadDirect('B'), 'R', [bus], { now, beaconMs: 50 });
    const c = await withRelayFallback(deadDirect('C'), 'R', [bus], { now: () => t, beaconMs: 60_000 });
    const left: string[] = [];
    a.onPeerLeave((id) => left.push(id));
    await settle();
    b.close(); // says goodbye
    await settle();
    expect(left).toEqual(['B']);
    // C stops beaconing (its interval is huge): after the expiry it is gone too
    t += 13_000;
    await settle(120);
    expect(left).toEqual(['B', 'C']);
    a.close();
    c.close();
  });

  it('a guest joins a lobby over the relay alone (no direct connection at all)', async () => {
    await loadGame('spy.classic');
    const bus = new MemBus();
    const link = (id: string) => () => withRelayFallback(deadDirect(id), 'K7QM', [bus]);
    const hostT = new PeerTransport('relay-test', link('host-peer'));
    const host = HostSession.create(
      'K7QM',
      { name: 'میزبان', deviceId: 'device-host-0001' },
      {
        transport: hostT,
        now: Date.now,
        loadGame,
        tickMs: 100,
      },
    );
    await host.start();
    const guestT = new PeerTransport('relay-test', link('guest-peer'));
    let state: ClientState | null = null;
    const hello = { name: 'مهمان', deviceId: 'device-guest-001' };
    const guest = new ClientSession(transportLink(guestT, 'K7QM', hello), {
      hello,
      onChange: (s) => (state = s),
    });
    await vi.waitFor(() => expect(state?.status).toBe('online'), { timeout: 10_000, interval: 20 });
    expect(state!.lobby?.players.map((p) => p.name)).toEqual(['میزبان', 'مهمان']);
    guest.close();
    host.stop();
    hostT.leave();
    // generous: key generation + loading the game is slow when the whole suite runs in parallel
  }, 20_000);
});
