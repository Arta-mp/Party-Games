import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { LocalHub, LocalTransport } from '@/core/net/local';
import { loadGame } from '@/games/registry';
import { ClientSession, transportLink, type ClientState } from './client';
import { HostSession } from './host';

let clock = 1_000_000;
const now = () => clock;

async function flush(rounds = 12) {
  for (let i = 0; i < rounds; i++) await vi.advanceTimersByTimeAsync(0);
}

function room(load = loadGame) {
  const hub = new LocalHub();
  const hostT = new LocalTransport(hub);
  const host = HostSession.create(
    'K7QM',
    { name: 'میزبان', deviceId: 'device-host-0001' },
    { transport: hostT, now, loadGame: load, seed: () => 7, tickMs: 100 },
  );
  const hostState: { s: ClientState | null } = { s: null };
  const hostHello = { name: 'میزبان', deviceId: 'device-host-0001' };
  const hostClient = new ClientSession(host.localLink(hostHello), {
    hello: hostHello,
    onChange: (s) => (hostState.s = s),
    localNow: now,
  });
  const join = (name: string) => {
    const hello = { name, deviceId: `device-${name}-xxxxxxxx` };
    return new ClientSession(transportLink(new LocalTransport(hub), 'K7QM', hello), {
      hello,
      onChange: () => undefined,
      localNow: now,
    });
  };
  return { host, hostClient, hostState, join };
}

beforeAll(async () => {
  await loadGame('spy.classic');
});
beforeEach(() => {
  vi.useFakeTimers();
  clock = 1_000_000;
});
afterEach(() => vi.useRealTimers());

describe('every action gets an answer (no endless "sending…")', () => {
  it('a game action that changes nothing is still acknowledged', async () => {
    const r = room();
    await r.host.start();
    const guests = [r.join('علی'), r.join('سارا'), r.join('رضا')];
    await flush();
    r.hostClient.lobbyAction({ type: 'select', gameId: 'spy.classic', config: undefined });
    await flush();
    for (const g of guests) g.lobbyAction({ type: 'ready', ready: true });
    await flush();
    r.hostClient.lobbyAction({ type: 'start' });
    await flush();
    expect(r.host.lobby.status).toBe('playing');
    const g = guests[0]!;
    // a well-formed action the game simply ignores right now (nothing changes, so no new view is sent)
    const before = r.host.runner!.state;
    g.gameAction({ type: 'vote', target: 'p9' });
    expect(g.state.pending).toBe(1);
    await flush();
    expect(r.host.runner!.state).toBe(before);
    expect(g.state.lastError).toBeNull(); // settled by the ack, not by an error
    expect(g.state.pending).toBe(0);
  });

  it('a double-tapped "start" starts the game once', async () => {
    const r = room();
    await r.host.start();
    const guests = [r.join('علی'), r.join('سارا')];
    await flush();
    r.hostClient.lobbyAction({ type: 'select', gameId: 'spy.classic', config: undefined });
    await flush();
    for (const g of guests) g.lobbyAction({ type: 'ready', ready: true });
    await flush();
    r.hostClient.lobbyAction({ type: 'start' });
    r.hostClient.lobbyAction({ type: 'start' });
    await flush();
    expect(r.host.lobby.round).toBe(1);
  });

  it('"can\'t start" errors carry the message and its numbers', async () => {
    const r = room();
    await r.host.start();
    const g = r.join('علی');
    await flush();
    r.hostClient.lobbyAction({ type: 'select', gameId: 'spy.classic', config: undefined });
    await flush();
    g.lobbyAction({ type: 'ready', ready: true });
    await flush();
    r.hostClient.lobbyAction({ type: 'start' });
    await flush();
    expect(r.hostState.s?.lastError).toBe('err.minPlayers');
    expect(r.hostState.s?.errorParams).toEqual({ n: 3 });
    expect(r.hostState.s?.pending).toBe(0);
  });

  it('a game whose code fails to download is reported, not left hanging', async () => {
    const r = room((id) => (id === 'spy.classic' ? Promise.reject(new Error('offline')) : loadGame(id)));
    const err = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    await r.host.start();
    await flush();
    r.hostClient.lobbyAction({ type: 'select', gameId: 'spy.classic', config: undefined });
    await flush();
    expect(r.hostState.s?.lastError).toBe('bad-config');
    expect(r.hostState.s?.pending).toBe(0);
    err.mockRestore();
  });
});
