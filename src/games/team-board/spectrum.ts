import { z } from 'zod';
import { itemsOf } from '@/content/builtin';
import { packSelection } from '@/content/schema';
import { clone, type GameModule, type GameResult, type Player, type PlayerId } from '@/core/engine/types';
import { isAway, present, sameIds } from '../away';
import { makeTeams } from '../word-guess/core';
import { META } from '../meta';
import { SpectrumPlay, SpectrumSetup } from './spectrum-ui';

/**
 * «طیف‌سنج»: a two-ended spectrum and a hidden target (0–100). The psychic gives a clue, the team moves
 * a shared dial, the other team bets left/right. 4/3/2 points by distance, +1 for a correct counter-bet.
 */
export const specConfig = z.object({
  /** teams = two teams race to the target; coop = everyone together, beat your best score */
  mode: z.enum(['teams', 'coop']).default('teams'),
  target: z.number().int().min(3).max(20).default(10),
  maxRounds: z.number().int().min(2).max(30).default(12),
  packs: packSelection.default({ builtin: ['spectrums-fa'], custom: [] }),
  /** how wide the scoring bands are around the target */
  zones: z.enum(['wide', 'normal', 'narrow']).default('normal'),
  /** teams: the other team bets left/right for +1 */
  counterBet: z.boolean().default(true),
});
export type SpecConfig = z.infer<typeof specConfig>;

/** distance limits for 4 / 3 / 2 points */
export const ZONES: Record<SpecConfig['zones'], [number, number, number]> = {
  wide: [6, 16, 26],
  normal: [4, 12, 20],
  narrow: [3, 8, 14],
};

export const specAction = z.discriminatedUnion('type', [
  z.object({ type: z.literal('clue'), text: z.string().trim().min(1).max(60) }),
  z.object({ type: z.literal('dial'), value: z.number().min(0).max(100) }),
  z.object({ type: z.literal('lock') }),
  z.object({ type: z.literal('counter'), side: z.enum(['left', 'right']) }),
  z.object({ type: z.literal('next') }),
]);
export type SpecAction = z.infer<typeof specAction>;

export interface SpecState {
  local: boolean;
  hostId: PlayerId;
  players: Player[];
  teams: PlayerId[][];
  cfg: SpecConfig;
  spectrums: { left: string; right: string }[];
  round: number;
  target: number;
  dial: number;
  clue: string | null;
  counter: 'left' | 'right' | null;
  phase: 'clue' | 'dial' | 'counter' | 'reveal' | 'over';
  scores: number[];
  last: { points: number; counterOk: boolean } | null;
  /** online players who left or dropped: an away psychic's round goes to the next one */
  away?: PlayerId[];
}

export interface SpecView {
  phase: SpecState['phase'];
  players: Player[];
  teams: PlayerId[][];
  activeTeam: number;
  psychic: PlayerId;
  spectrum: { left: string; right: string };
  target: number | null;
  dial: number;
  clue: string | null;
  counter: SpecState['counter'];
  scores: number[];
  goal: number;
  coop: boolean;
  maxRounds: number;
  round: number;
  myTeam: number;
  last: SpecState['last'];
  local: boolean;
  /** scoring band limits (4 / 3 / 2 points) */
  zones: [number, number, number];
  counterBet: boolean;
}

export function pointsFor(dial: number, target: number, zones: SpecConfig['zones'] = 'normal'): number {
  const d = Math.abs(dial - target);
  const [a, b, c] = ZONES[zones] ?? ZONES.normal;
  return d <= a ? 4 : d <= b ? 3 : d <= c ? 2 : 0;
}

const points = (s: SpecState) => pointsFor(s.dial, s.target, s.cfg.zones);

/** teams without a counter-bet (or nobody left to make it): score the dial straight away */
function scoreNoCounter(s: SpecState) {
  const a = active(s);
  const pts = points(s);
  s.scores[a]! += pts;
  s.last = { points: pts, counterOk: false };
  s.phase = s.cfg.mode === 'teams' && s.scores.some((x) => x >= s.cfg.target) ? 'over' : 'reveal';
}

const active = (s: SpecState) => s.round % s.teams.length;
const psychicOf = (s: SpecState) => {
  const team = s.teams[active(s)]!;
  return team[Math.floor(s.round / s.teams.length) % team.length]!;
};
const teamOf = (s: SpecState, p: PlayerId) => s.teams.findIndex((t) => t.includes(p));

function nextRound(s: SpecState, rng: { int(a: number, b: number): number }) {
  s.round++;
  if (s.round >= s.cfg.maxRounds) {
    s.phase = 'over';
    return;
  }
  s.target = rng.int(5, 95);
  s.dial = 50;
  s.clue = null;
  s.counter = null;
  s.phase = 'clue';
}

/** score the dial (coop / no counter-bet) or open the counter-bet (teams) */
function lockDial(s: SpecState) {
  if (s.cfg.mode === 'coop' || s.cfg.counterBet === false) return scoreNoCounter(s);
  s.phase = 'counter';
}

/** online: skip an away psychic, lock the dial / skip the counter-bet when the whole team is away */
function awaySpec(state: SpecState, away: PlayerId[], ctx: { rng: { int(a: number, b: number): number } }) {
  const s = clone(state);
  s.away = [...away];
  let moved = false;
  const a = active(s);
  if (s.phase === 'dial' && present(s, s.teams[a]!).filter((p) => p !== psychicOf(s)).length === 0) {
    lockDial(s);
    moved = true;
  }
  if (s.phase === 'counter' && present(s, s.teams[1 - a] ?? []).length === 0) {
    // nobody to bet against: score without a counter-bet
    scoreNoCounter(s);
    moved = true;
  }
  for (let i = 0; s.phase === 'clue' && isAway(s, psychicOf(s)) && i < s.cfg.maxRounds; i++) {
    nextRound(s, ctx.rng);
    moved = true;
  }
  return moved || !sameIds(state.away, away) ? s : state;
}

export const spectrum: GameModule<SpecConfig, SpecState, SpecAction, SpecView> = {
  id: 'board.spectrum',
  family: 'team-board',
  meta: META['board.spectrum'],
  configSchema: specConfig,
  actionSchema: specAction,
  defaultConfig: specConfig.parse({}),
  setup(players, cfg, rng, opts) {
    return {
      local: opts.local,
      hostId: opts.hostId,
      players,
      teams: cfg.mode === 'coop' ? [rng.shuffle(players.map((p) => p.id))] : makeTeams(players, 2, rng),
      cfg,
      spectrums: rng.shuffle(itemsOf('spectrums', cfg.packs)),
      round: 0,
      target: rng.int(5, 95),
      dial: 50,
      clue: null,
      counter: null,
      phase: 'clue',
      scores: cfg.mode === 'coop' ? [0] : [0, 0],
      last: null,
    };
  },
  reduce(state, action, actor, ctx) {
    const s = clone(state);
    const a = active(s);
    const onTeam = s.local || (teamOf(s, actor) === a && actor !== psychicOf(s));
    switch (action.type) {
      case 'clue':
        if (s.phase !== 'clue' || !(actor === psychicOf(s) || s.local)) return state;
        s.clue = action.text;
        s.phase = 'dial';
        return s;
      case 'dial':
        if (s.phase !== 'dial' || !onTeam) return state;
        s.dial = Math.round(action.value);
        return s;
      case 'lock': {
        if (s.phase !== 'dial' || !onTeam) return state;
        lockDial(s);
        return s;
      }
      case 'counter': {
        if (s.phase !== 'counter' || !(s.local || (teamOf(s, actor) >= 0 && teamOf(s, actor) !== a)))
          return state;
        s.counter = action.side;
        const pts = points(s);
        const counterOk = pts < 4 && (action.side === 'left' ? s.target < s.dial : s.target > s.dial);
        s.scores[a]! += pts;
        if (counterOk) s.scores[1 - a]! += 1;
        s.last = { points: pts, counterOk };
        s.phase = s.scores.some((x) => x >= s.cfg.target) ? 'over' : 'reveal';
        return s;
      }
      case 'next':
        if (s.phase !== 'reveal' || !(s.local || actor === s.hostId || actor === psychicOf(s))) return state;
        nextRound(s, ctx.rng);
        return s;
      default:
        return state;
    }
  },
  viewFor(s, viewer) {
    const psychic = psychicOf(s);
    const reveal = s.phase === 'reveal' || s.phase === 'over';
    return {
      phase: s.phase,
      players: s.players,
      teams: s.teams,
      activeTeam: active(s),
      psychic,
      spectrum: s.spectrums[s.round % s.spectrums.length]!,
      target: reveal || (viewer === psychic && s.phase === 'clue') ? s.target : null,
      dial: s.dial,
      clue: s.clue,
      counter: s.counter,
      scores: s.scores,
      goal: s.cfg.target,
      coop: s.cfg.mode === 'coop',
      maxRounds: s.cfg.maxRounds,
      round: s.round,
      myTeam: viewer === 'public' ? -1 : teamOf(s, viewer),
      last: s.last,
      local: s.local,
      zones: ZONES[s.cfg.zones] ?? ZONES.normal,
      counterBet: s.cfg.mode === 'teams' && s.cfg.counterBet !== false,
    };
  },
  result(s): GameResult | null {
    if (s.phase !== 'over') return null;
    if (s.cfg.mode === 'coop') {
      const max = s.cfg.maxRounds * 4;
      return {
        winners: s.scores[0]! * 2 >= max ? s.players.map((p) => p.id) : [],
        title: { k: 'spec.coopResult', p: { n: s.scores[0]!, max } },
        scores: Object.fromEntries(s.players.map((p) => [p.id, Math.round(s.scores[0]! / 4)])),
      };
    }
    const win = s.scores[0] === s.scores[1] ? -1 : s.scores[0]! > s.scores[1]! ? 0 : 1;
    const winners = win < 0 ? s.players.map((p) => p.id) : s.teams[win]!;
    return {
      winners,
      title: win < 0 ? { k: 'wg.result.tie' } : { k: 'wg.result.team', p: { team: win + 1 } },
      lines: s.scores.map((v, i) => ({ k: 'wg.teamScore', p: { team: i + 1, n: v } })),
      scores: Object.fromEntries(winners.map((w) => [w, 2])),
    };
  },
  pending: (s) => (s.phase === 'clue' ? [psychicOf(s)] : []),
  away: awaySpec,
  quietActions: ['dial'],
  // teams: each team needs a psychic and someone to turn the dial
  validate: (c, n) => {
    const min = c.mode === 'teams' ? 4 : 3;
    return n < min ? { k: 'err.minPlayers', p: { n: min } } : null;
  },
  screens: { Setup: SpectrumSetup, Play: SpectrumPlay },
};
