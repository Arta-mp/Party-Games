import { create } from 'zustand';
import { translate } from '@/i18n';
import type { AnyGameModule } from '@/core/engine/types';
import { useIdentity } from '@/core/identity/store';
import { ClientSession, transportLink, type ClientState, type Promotion } from '@/core/lobby/client';
import { HostSession, type HostDeps, type HostSnapshot } from '@/core/lobby/host';
import type { LobbyState } from '@/core/lobby/lobby';
import { createTransport } from '@/core/net/factory';
import { makeRoomCode, type Hello, type LobbyAction } from '@/core/net/protocol';
import type { Transport } from '@/core/net/transport';
import { loadGame } from '@/games/registry';
import { readJSON, removeKey, writeJSON } from '@/lib/storage';
import { useSettings } from './settings';

/** App-level online session: one ClientSession (the host uses a loopback one) + optional HostSession. */
interface OnlineStore {
  code: string | null;
  role: 'host' | 'client' | null;
  state: ClientState | null;
  module: AnyGameModule | null;
  transportKind: string | null;
  createLobby(): Promise<string>;
  join(code: string): void;
  /** after a refresh: resume hosting from the snapshot, or re-join as client */
  resume(code: string): Promise<void>;
  leave(): void;
  lobbyAction(a: LobbyAction): void;
  gameAction(a: unknown): void;
  now(): number;
}

const SESSION_KEY = 'pg:session';
const hostKey = (code: string) => `pg:host:${code}`;
const SNAPSHOT_TTL = 3 * 60 * 60 * 1000;

let host: HostSession | null = null;
let client: ClientSession | null = null;
let transport: Transport | null = null;
let moduleFor: string | null = null;
/** the hello our session (re)sends to the host; kept up to date when the player renames themself */
let myHello: Hello | null = null;

function hello(): Hello {
  const id = useIdentity.getState();
  return { name: id.name ?? translate(useSettings.getState().lang, 'common.guest'), deviceId: id.deviceId };
}

export const useOnline = create<OnlineStore>((set, get) => {
  // a new name (settings → change name) while in a room: tell the room, and use it on reconnects
  useIdentity.subscribe((id, prev) => {
    if (!id.name || id.name === prev.name) return;
    if (myHello) myHello.name = id.name;
    client?.lobbyAction({ type: 'rename', name: id.name });
  });
  const onChange = (s: ClientState) => {
    set({ state: s });
    if (s.gameId && s.gameId !== moduleFor) {
      moduleFor = s.gameId;
      const id = s.gameId;
      loadGame(id).then(
        (m) => moduleFor === m.id && set({ module: m }),
        // download failed (bad signal): forget it so the next update from the host tries again
        () => moduleFor === id && (moduleFor = null),
      );
    }
    if (!s.gameId && get().module) {
      moduleFor = null;
      set({ module: null });
    }
  };

  const deps = (code: string): HostDeps => ({
    transport: transport!,
    now: Date.now,
    loadGame,
    persist: (snap) => writeJSON(hostKey(code), snap),
    onStepDown: () => {
      // transfer done or a newer host exists (we were away too long): continue as a normal player
      // of the same room, in our old seat
      const seat = get().state?.playerId ?? undefined;
      host?.stop();
      host = null;
      client?.close();
      client = null;
      transport?.leave();
      removeKey(hostKey(code));
      startClient(code, seat);
    },
  });

  const startLoopback = (code: string, h: HostSession) => {
    host = h;
    const hi = (myHello = hello());
    client = new ClientSession(h.localLink(hi), { hello: hi, onChange });
    set({ code, role: 'host', transportKind: transport?.kind ?? null });
    writeJSON(SESSION_KEY, { code, role: 'host' });
  };

  const onPromote = async (p: Promotion) => {
    const code = get().code!;
    client?.close();
    client = null;
    transport = createTransport(useSettings.getState());
    const h =
      p.kind === 'snapshot'
        ? await HostSession.restore(p.data, deps(code))
        : HostSession.fromLobby(
            p.lobby as LobbyState,
            { id: get().state!.playerId!, deviceId: hello().deviceId },
            deps(code),
          );
    await h.start();
    startLoopback(code, h);
  };

  const startClient = (code: string, seat?: string) => {
    transport = createTransport(useSettings.getState());
    const hi = (myHello = { ...hello(), ...(seat ? { playerId: seat } : {}) });
    client = new ClientSession(transportLink(transport, code, hi), {
      hello: hi,
      onChange,
      onPromote: (p) => void onPromote(p),
    });
    set({ code, role: 'client', transportKind: transport.kind });
    writeJSON(SESSION_KEY, { code, role: 'client' });
  };

  const teardown = () => {
    host?.stop();
    host = null;
    client?.close();
    client = null;
    transport?.leave();
    transport = null;
    moduleFor = null;
  };

  return {
    code: null,
    role: null,
    state: null,
    module: null,
    transportKind: null,
    async createLobby() {
      teardown();
      const code = makeRoomCode();
      transport = createTransport(useSettings.getState());
      const h = HostSession.create(code, hello(), deps(code));
      startLoopback(code, h);
      await h.start();
      return code;
    },
    join(code) {
      if (get().code === code && client) return;
      teardown();
      set({ state: null, module: null });
      startClient(code);
    },
    async resume(code) {
      if (get().code === code && client) return;
      const saved = readJSON<{ code: string; role: string } | null>(SESSION_KEY, null);
      const snap = readJSON<HostSnapshot | null>(hostKey(code), null);
      if (saved?.code === code && saved.role === 'host' && snap && Date.now() - snap.savedAt < SNAPSHOT_TTL) {
        teardown();
        transport = createTransport(useSettings.getState());
        const h = await HostSession.restore(snap, deps(code));
        startLoopback(code, h);
        await h.start();
        return;
      }
      get().join(code);
    },
    leave() {
      const code = get().code;
      if (host && get().role === 'host') {
        // leaving for good: hand the room and the running game to the next player, then disconnect
        // (in the background, so the UI can go home right away)
        const [h, c, t] = [host, client, transport];
        host = null;
        client = null;
        transport = null;
        moduleFor = null;
        void h.handOver().finally(() => {
          h.stop();
          c?.close();
          t?.leave();
        });
      } else if (client && get().role === 'client') {
        // tell the host we're gone for good (the game skips our turns at once), then disconnect
        const [c, t] = [client, transport];
        client = null;
        transport = null;
        moduleFor = null;
        c.lobbyAction({ type: 'leave' });
        setTimeout(() => {
          c.close();
          t?.leave();
        }, 400);
      }
      teardown();
      if (code) removeKey(hostKey(code));
      removeKey(SESSION_KEY);
      set({ code: null, role: null, state: null, module: null });
    },
    lobbyAction: (a) => client?.lobbyAction(a),
    gameAction: (a) => {
      const type = (a as { type?: unknown } | null)?.type;
      const quiet = typeof type === 'string' && !!get().module?.quietActions?.includes(type);
      client?.gameAction(a, { quiet });
    },
    now: () => client?.now() ?? Date.now(),
  };
});
