import { afterEach, describe, expect, it, vi } from 'vitest';
import { ClientSession, PENDING_GIVE_UP_MS, type ClientLink, type ClientState } from './client';

/** a link whose host we drive by hand */
function fakeLink() {
  let onMsg: (m: unknown) => void = () => undefined;
  let onHost: (present: boolean) => void = () => undefined;
  const sent: unknown[] = [];
  const link: ClientLink = {
    send: (m) => void sent.push(m),
    onMessage: (cb) => ((onMsg = cb), () => undefined),
    onHost: (cb) => ((onHost = cb), () => undefined),
    close: () => undefined,
  };
  return { link, sent, reply: (m: unknown) => onMsg(m), host: (p: boolean) => onHost(p) };
}

function session() {
  const f = fakeLink();
  let state: ClientState | null = null;
  let t = 1000;
  const c = new ClientSession(f.link, {
    hello: { name: 'مهمان', deviceId: 'device-guest-001' },
    onChange: (s) => (state = s),
    localNow: () => t,
  });
  return { ...f, c, state: () => state ?? c.state, tick: (ms: number) => (t += ms) };
}

afterEach(() => vi.useRealTimers());

describe('client: actions in flight (drives the activity bar and optimistic buttons)', () => {
  it('counts sent actions until the host replies', () => {
    const s = session();
    s.reply({ t: 'welcome', playerId: 'p2', now: 1000 });
    expect(s.state().pending).toBe(0);
    s.c.lobbyAction({ type: 'ready', ready: true });
    s.tick(50);
    s.c.lobbyAction({ type: 'ready', ready: false });
    expect(s.state().pending).toBe(2);
    expect(s.state().pendingAt).toBe(1000); // the oldest one
    s.reply({ t: 'error', code: 'not-host' });
    expect(s.state()).toMatchObject({ pending: 0, pendingAt: null });
    s.c.close();
  });

  it('gives up waiting after a while (an action the host had nothing to say about)', () => {
    vi.useFakeTimers();
    const s = session();
    s.c.gameAction({ type: 'noop' });
    expect(s.state().pending).toBe(1);
    vi.advanceTimersByTime(PENDING_GIVE_UP_MS + 1);
    expect(s.state().pending).toBe(0);
    s.c.close();
  });

  it('notes when the host has been found, and clears waits when the host drops', () => {
    const s = session();
    expect(s.state().hostSeen).toBe(false);
    s.host(true);
    expect(s.state().hostSeen).toBe(true);
    s.c.gameAction({ type: 'x' });
    s.host(false);
    expect(s.state()).toMatchObject({ status: 'host-lost', pending: 0 });
    s.c.close();
  });
});
