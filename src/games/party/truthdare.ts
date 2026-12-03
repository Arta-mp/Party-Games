import { z } from 'zod';
import { itemsOf } from '@/content/builtin';
import { packSelection } from '@/content/schema';
import { clone, type GameModule, type Player, type PlayerId } from '@/core/engine/types';
import { isAway, sameIds } from '../away';
import { META } from '../meta';
import { TruthDarePlay, TruthDareSetup } from './truthdare-ui';

/**
 * «جرأت حقیقت»: a spinning bottle picks a player, they choose truth or dare from the enabled categories;
 * any other player may replace the drawn card with one they write themselves.
 */
/** how long the bottle spins on screen; a card drawn during the spin starts its timer after it */
export const SPIN_MS = 3200;

export const CATEGORIES = ['family', 'friends', 'spicy', 'couples', 'colleagues', 'adult'] as const;
export type TDCategory = (typeof CATEGORIES)[number];

export const tdConfig = z.object({
  categories: z.array(z.enum(CATEGORIES)).min(1).default(['family', 'friends']),
  turns: z.number().int().min(2).max(60).default(12),
  packs: packSelection.default({ builtin: ['truthdare-fa'], custom: [] }),
  /** both = the chosen player picks; truth/dare only; random = the app decides */
  choice: z.enum(['both', 'truth', 'dare', 'random']).default('both'),
  /** skipping a card costs a point */
  skipPenalty: z.boolean().default(false),
  /** countdown shown while the task is done, 0 = none */
  taskSeconds: z.number().int().min(0).max(300).default(0),
});
export type TDConfig = z.infer<typeof tdConfig>;

export const tdAction = z.discriminatedUnion('type', [
  z.object({ type: z.literal('spin') }),
  z.object({ type: z.literal('choose'), kind: z.enum(['truth', 'dare']) }),
  z.object({ type: z.literal('custom'), text: z.string().trim().min(3).max(200) }),
  z.object({ type: z.literal('done'), ok: z.boolean() }),
  z.object({ type: z.literal('end') }),
]);
export type TDAction = z.infer<typeof tdAction>;

export interface TDState {
  local: boolean;
  hostId: PlayerId;
  players: Player[];
  cfg: TDConfig;
  phase: 'spin' | 'choose' | 'task' | 'over';
  turn: number;
  current: PlayerId | null;
  spinId: number;
  kind: 'truth' | 'dare' | null;
  prompt: string | null;
  /** who wrote the current card (null = drawn from the deck) */
  author: PlayerId | null;
  used: string[];
  points: Record<PlayerId, number>;
  /** online players who left or dropped: the spinner skips them */
  away?: PlayerId[];
  /** task countdown (only shown, nothing happens when it ends) */
  endsAt?: number | null;
}

export type TDView = Omit<TDState, 'used' | 'hostId' | 'cfg' | 'away' | 'endsAt'> & {
  categories: TDCategory[];
  turns: number;
  endsAt: number | null;
  taskSeconds: number;
};

/** draws a fresh truth or dare from the enabled categories and starts the task */
function drawCard(
  s: TDState,
  kind: 'truth' | 'dare',
  rng: { pick<T>(x: readonly T[]): T },
  now: number,
  delay = 0,
) {
  const cats: string[] = s.cfg.categories;
  const all = itemsOf('questions', s.cfg.packs).filter(
    (q) => q.type === kind && cats.includes(q.level ?? 'family'),
  );
  const fresh = all.filter((q) => !s.used.includes(q.q));
  const pick = rng.pick(fresh.length ? fresh : all.length ? all : [{ q: '—' }]);
  s.used.push(pick.q);
  s.kind = kind;
  s.prompt = pick.q;
  s.author = null;
  s.phase = 'task';
  s.endsAt = s.cfg.taskSeconds ? now + delay + s.cfg.taskSeconds * 1000 : null;
}

export const truthDare: GameModule<TDConfig, TDState, TDAction, TDView> = {
  id: 'party.truthdare',
  family: 'party',
  meta: META['party.truthdare'],
  configSchema: tdConfig,
  actionSchema: tdAction,
  defaultConfig: tdConfig.parse({}),
  setup: (players, cfg, _rng, opts) => ({
    local: opts.local,
    hostId: opts.hostId,
    players,
    cfg,
    phase: 'spin',
    turn: 0,
    current: null,
    spinId: 0,
    kind: null,
    prompt: null,
    author: null,
    used: [],
    points: Object.fromEntries(players.map((p) => [p.id, 0])),
  }),
  reduce(state, action, actor, ctx) {
    const s = clone(state);
    const hostOk = s.local || actor === s.hostId;
    switch (action.type) {
      case 'spin': {
        if (s.phase !== 'spin' || !hostOk) return state;
        const here = s.players.filter((p) => !isAway(s, p.id));
        const pool = here.filter((p) => p.id !== s.current);
        s.current = ctx.rng.pick(pool.length ? pool : here.length ? here : s.players).id;
        s.spinId++;
        const choice = s.cfg.choice ?? 'both';
        if (choice === 'both') s.phase = 'choose';
        else
          drawCard(
            s,
            choice === 'random' ? (ctx.rng.chance(0.5) ? 'truth' : 'dare') : choice,
            ctx.rng,
            ctx.now,
            SPIN_MS,
          );
        return s;
      }
      case 'choose': {
        if (s.phase !== 'choose' || (actor !== s.current && !s.local)) return state;
        drawCard(s, action.kind, ctx.rng, ctx.now);
        return s;
      }
      case 'custom': {
        // someone else writes their own truth/dare for the chosen player; the first one written stays
        // (a later write would silently replace a card someone just wrote)
        if (s.phase !== 'task' || (actor === s.current && !s.local) || s.author != null) return state;
        s.prompt = action.text;
        s.author = actor;
        return s;
      }
      case 'done': {
        if (s.phase !== 'task') return state;
        // online, the chosen player can't award themselves the point: someone else confirms it was done
        // (any other player, the host included); skipping is up to the chosen player or the host
        if (action.ok && !s.local && actor === s.current) return state;
        if (!action.ok && !(hostOk || actor === s.current)) return state;
        if (action.ok && s.current)
          s.points[s.current] = (s.points[s.current] ?? 0) + (s.kind === 'dare' ? 2 : 1);
        if (!action.ok && s.current && s.cfg.skipPenalty)
          s.points[s.current] = (s.points[s.current] ?? 0) - 1;
        s.turn++;
        s.kind = null;
        s.prompt = null;
        s.author = null;
        s.endsAt = null;
        s.phase = s.turn >= s.cfg.turns ? 'over' : 'spin';
        return s;
      }
      case 'end':
        if (!hostOk || s.phase === 'over') return state;
        s.phase = 'over';
        return s;
      default:
        return state;
    }
  },
  viewFor: (s) => ({
    local: s.local,
    players: s.players,
    phase: s.phase,
    turn: s.turn,
    current: s.current,
    spinId: s.spinId,
    kind: s.kind,
    prompt: s.prompt,
    author: s.author,
    points: s.points,
    categories: s.cfg.categories,
    turns: s.cfg.turns,
    endsAt: s.phase === 'task' ? (s.endsAt ?? null) : null,
    taskSeconds: s.cfg.taskSeconds ?? 0,
  }),
  result(s) {
    if (s.phase !== 'over') return null;
    const max = Math.max(...Object.values(s.points));
    const winners = Object.keys(s.points).filter((p) => s.points[p] === max && max > 0);
    return {
      winners,
      title: { k: 'td.result' },
      scores: Object.fromEntries(winners.map((w) => [w, 2])),
      reveal: s.players.map((p) => ({ playerId: p.id, label: `${s.points[p.id] ?? 0}` })),
      highlights: winners.map((w) => ({ key: 'mvp', playerId: w })),
    };
  },
  /** online: the spinner skips away players; if the chosen one goes away, spin again */
  away(state, away) {
    const lost =
      (state.phase === 'choose' || state.phase === 'task') && !!state.current && away.includes(state.current);
    if (!lost && sameIds(state.away, away)) return state;
    const s = { ...state, away: [...away] };
    return lost ? { ...s, phase: 'spin', kind: null, prompt: null, author: null, endsAt: null } : s;
  },
  validate: (_c, n) => (n < 2 ? { k: 'err.minPlayers', p: { n: 2 } } : null),
  screens: { Setup: TruthDareSetup, Play: TruthDarePlay },
};
