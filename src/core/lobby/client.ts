import {
  hostMsgSchema,
  type ClientMsg,
  type Envelope,
  type Hello,
  type LobbyAction,
} from '@/core/net/protocol';
import { HOST_PEER, type Transport, type Unsubscribe } from '@/core/net/transport';
import { electHost, type LobbyState } from './lobby';
import type { HostSnapshot } from './host';

/** How a client reaches the host: over a Transport, or the host's own in-process loopback. */
export interface ClientLink {
  send(msg: ClientMsg): void;
  onMessage(cb: (msg: unknown) => void): Unsubscribe;
  onHost(cb: (present: boolean) => void): Unsubscribe;
  close(): void;
}

export function transportLink(t: Transport, code: string, hello: Hello): ClientLink {
  void t.join(code, hello);
  return {
    send: (m) => t.toHost(m),
    onMessage: (cb) => t.on('message', (m) => cb(m)),
    onHost: (cb) => {
      const a = t.on('peer-join', (p) => p === HOST_PEER && cb(true));
      const b = t.on('peer-leave', (p) => p === HOST_PEER && cb(false));
      return () => (a(), b());
    },
    close: () => t.leave(),
  };
}

export type ClientStatus = 'connecting' | 'online' | 'host-lost' | 'kicked' | 'locked' | 'in-game' | 'full';

export interface ClientState {
  status: ClientStatus;
  playerId: string | null;
  lobby: LobbyState | null;
  gameId: string | null;
  view: unknown;
  rev: number;
  /** host clock − local clock */
  offset: number;
  lastError: string | null;
  /** values for the error message's placeholders (e.g. the minimum player count) */
  errorParams: Record<string, string | number> | null;
  /** local time of the last error (a repeated error code is still a new event) */
  errorAt: number | null;
  hostLostAt: number | null;
  /** the host's peer has been seen (we're past "finding the host", now joining) */
  hostSeen: boolean;
  /** actions sent and not yet answered (any lobby/view/error reply settles them) */
  pending: number;
  /** local time the oldest unanswered action was sent */
  pendingAt: number | null;
}

/** an action with no reply after this long is given up on (the host may simply have had nothing to say) */
export const PENDING_GIVE_UP_MS = 10_000;

export type Promotion = { kind: 'snapshot'; data: HostSnapshot } | { kind: 'election'; lobby: LobbyState };

/**
 * A host that drops (bad signal, locked screen, refresh) gets this long to come back; the lobby and the
 * game simply wait for it. Only if it never returns is a new host elected (a host that *leaves* hands
 * the room over at once instead, see HostSession.handOver).
 */
export const HOST_GRACE_MS = 120_000;
/** if the elected player is gone too, the next one takes over after this */
export const HOST_STEP_MS = 10_000;

export class ClientSession {
  state: ClientState = {
    status: 'connecting',
    playerId: null,
    lobby: null,
    gameId: null,
    view: null,
    rev: -1,
    offset: 0,
    lastError: null,
    errorParams: null,
    errorAt: null,
    hostLostAt: null,
    hostSeen: false,
    pending: 0,
    pendingAt: null,
  };
  private seq = 0;
  private pendingTimer: ReturnType<typeof setTimeout> | null = null;
  private subs: Unsubscribe[] = [];
  private electionTimer: ReturnType<typeof setInterval> | null = null;

  constructor(
    private link: ClientLink,
    private opts: {
      hello: Hello;
      onChange: (s: ClientState) => void;
      onPromote?: (p: Promotion) => void;
      localNow?: () => number;
      graceMs?: number;
    },
  ) {
    this.subs.push(
      link.onMessage((m) => this.handle(m)),
      link.onHost((present) => (present ? this.hostUp() : this.hostDown())),
    );
  }

  private localNow() {
    return this.opts.localNow?.() ?? Date.now();
  }

  /** host-synchronised clock (used for endsAt timers) */
  now = () => this.localNow() + this.state.offset;

  private set(patch: Partial<ClientState>) {
    this.state = { ...this.state, ...patch };
    this.opts.onChange(this.state);
  }

  private handle(raw: unknown) {
    const parsed = hostMsgSchema.safeParse(raw);
    if (!parsed.success) return;
    const msg = parsed.data;
    const offset = 'now' in msg ? msg.now - this.localNow() : this.state.offset;
    if (msg.t === 'lobby' || msg.t === 'view' || msg.t === 'error' || msg.t === 'welcome' || msg.t === 'ack')
      this.settle();
    switch (msg.t) {
      case 'welcome':
        this.opts.hello.playerId = msg.playerId;
        // a (new or restarted) host counts view revisions from scratch: accept its views
        this.set({
          playerId: msg.playerId,
          status: 'online',
          offset,
          hostLostAt: null,
          lastError: null,
          rev: -1,
        });
        break;
      case 'lobby': {
        const lobby = msg.lobby as unknown as LobbyState;
        // the room moved on: an earlier error (e.g. "not everyone is ready") no longer applies
        const patch: Partial<ClientState> = { lobby, offset, lastError: null };
        if (lobby.status === 'lobby') Object.assign(patch, { view: null, gameId: null });
        this.set(patch);
        break;
      }
      case 'view':
        if (msg.rev < this.state.rev && msg.gameId === this.state.gameId) return;
        this.set({ view: msg.view, gameId: msg.gameId, rev: msg.rev, offset, lastError: null });
        break;
      case 'error':
        if (msg.code === 'kicked' || msg.code === 'locked' || msg.code === 'in-game' || msg.code === 'full')
          this.set({ status: msg.code });
        else this.set({ lastError: msg.code, errorParams: msg.p ?? null, errorAt: this.localNow() });
        break;
      case 'snapshot':
        this.opts.onPromote?.({ kind: 'snapshot', data: msg.data as HostSnapshot });
        break;
      case 'pong':
        this.set({ offset });
        break;
    }
  }

  private hostUp() {
    this.stopElection();
    if (this.state.status === 'host-lost')
      this.set({ status: 'connecting', hostLostAt: null, hostSeen: true });
    else if (!this.state.hostSeen) this.set({ hostSeen: true });
  }

  private hostDown() {
    if (this.state.status === 'kicked') return;
    this.clearPendingTimer();
    this.set({ status: 'host-lost', hostLostAt: this.localNow(), pending: 0, pendingAt: null });
    this.stopElection();
    const grace = this.opts.graceMs ?? HOST_GRACE_MS;
    this.electionTimer = setInterval(() => this.checkElection(grace), Math.min(1000, grace / 4));
  }

  checkElection(grace = this.opts.graceMs ?? HOST_GRACE_MS) {
    const { lobby, playerId, hostLostAt, status } = this.state;
    if (status !== 'host-lost' || !lobby || !playerId || hostLostAt == null) return;
    const elected = electHost(
      lobby,
      this.localNow() - hostLostAt,
      grace,
      undefined,
      Math.min(grace, HOST_STEP_MS),
    );
    if (elected === playerId) {
      this.stopElection();
      this.opts.onPromote?.({ kind: 'election', lobby });
    }
  }

  private stopElection() {
    if (this.electionTimer) clearInterval(this.electionTimer);
    this.electionTimer = null;
  }

  /** 	rack: count it as waiting for a reply (false for background syncs such as typing) */
  send(env: Envelope, track = true) {
    this.link.send({ t: 'action', action: env, seq: ++this.seq });
    if (!track) return;
    this.set({ pending: this.state.pending + 1, pendingAt: this.state.pendingAt ?? this.localNow() });
    this.clearPendingTimer();
    this.pendingTimer = setTimeout(() => this.settle(), PENDING_GIVE_UP_MS);
  }

  /** a reply arrived (or we gave up waiting): nothing is in flight any more */
  private settle() {
    this.clearPendingTimer();
    if (this.state.pending) this.set({ pending: 0, pendingAt: null });
  }

  private clearPendingTimer() {
    if (this.pendingTimer) clearTimeout(this.pendingTimer);
    this.pendingTimer = null;
  }

  lobbyAction(a: LobbyAction) {
    this.send({ scope: 'lobby', a });
  }

  gameAction(a: unknown, opts: { quiet?: boolean } = {}) {
    this.send({ scope: 'game', a }, !opts.quiet);
  }

  close() {
    this.stopElection();
    this.clearPendingTimer();
    for (const u of this.subs.splice(0)) u();
    this.link.close();
  }
}
