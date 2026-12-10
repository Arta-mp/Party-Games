import { z } from 'zod';
import { clone, type GameModule, type GameResult, type PlayerId } from '@/core/engine/types';
import { META } from '../meta';
import { HeartsPlay, HeartsSetup } from './trick-ui';
import { FULL_DECK, rankOf, suitOf, type CardId } from './poker';
import {
  baseView,
  card,
  CLUBS,
  dealRound,
  followable,
  freshHand,
  HEARTS,
  ids,
  lowest,
  nameOf,
  nextSeat,
  playCard,
  RANK,
  say,
  SPADES,
  type TrickBase,
  type TrickViewBase,
} from './tricks';

/**
 * «دل» (Hearts): every player for themself, no trump. Before each hand three cards are passed (to
 * the next player, the previous one, across, then no pass). The 2♣ leads the first trick. Every
 * heart taken costs 1 point and the Q♠ 13; taking all of them («ماه را زدن») gives everyone else 26
 * instead. Hearts can't be led until one has been played. When someone reaches the limit, the
 * lowest score wins.
 */
export const heartsConfig = z.object({
  target: z.number().int().min(25).max(200).default(100),
});
export type HeartsConfig = z.infer<typeof heartsConfig>;

export const heartsAction = z.discriminatedUnion('type', [
  z.object({ type: z.literal('pass'), cards: z.array(z.number().int().min(0).max(51)).length(3) }),
  z.object({ type: z.literal('play'), card: z.number().int().min(0).max(51) }),
  z.object({ type: z.literal('nextHand') }),
  z.object({ type: z.literal('end') }),
]);
export type HeartsAction = z.infer<typeof heartsAction>;

export const TWO_CLUBS = card(CLUBS, RANK.TWO);
export const QUEEN_SPADES = card(SPADES, RANK.QUEEN);
export const heartPoints = (c: CardId) => (suitOf(c) === HEARTS ? 1 : c === QUEEN_SPADES ? 13 : 0);

/** seats to pass to, by hand: next, previous, across, none */
const PASS_SHIFT = [1, 3, 2, 0] as const;
export type PassDir = 'next' | 'prev' | 'across' | 'none';
const PASS_DIR: PassDir[] = ['next', 'prev', 'across', 'none'];

export interface HeartsHandResult {
  points: Record<PlayerId, number>;
  moon: PlayerId | null;
}

export interface HeartsState extends TrickBase {
  cfg: HeartsConfig;
  phase: 'pass' | 'play' | 'handOver' | 'over';
  passes: Record<PlayerId, CardId[] | null>;
  /** the cards each player received in the pass (shown to them only) */
  received: Record<PlayerId, CardId[]>;
  scores: Record<PlayerId, number>;
  /** tricks played this hand (the first trick has its own rules) */
  played: number;
  last: HeartsHandResult | null;
}

const passShift = (s: HeartsState) => PASS_SHIFT[(s.hand - 1) % 4]!;

function startHand(s: HeartsState, deck: CardId[]) {
  s.hand++;
  freshHand(s);
  dealRound(s, deck, 13);
  s.passes = Object.fromEntries(ids(s).map((p) => [p, null]));
  s.received = {};
  s.played = 0;
  s.last = null;
  if (passShift(s) === 0) startPlay(s);
  else {
    s.phase = 'pass';
    s.toAct = null;
  }
}

function startPlay(s: HeartsState) {
  s.phase = 'play';
  s.toAct = ids(s).find((p) => s.hands[p]!.includes(TWO_CLUBS))!;
}

function pass(s: HeartsState, p: PlayerId, cards: CardId[]): boolean {
  if (new Set(cards).size !== 3 || !cards.every((c) => s.hands[p]!.includes(c))) return false;
  s.passes[p] = cards;
  if (ids(s).some((x) => !s.passes[x])) return true;
  const k = passShift(s);
  const hands = Object.fromEntries(
    ids(s).map((x) => [x, s.hands[x]!.filter((c) => !s.passes[x]!.includes(c))]),
  );
  for (const x of ids(s)) {
    const to = nextSeat(s, x, k);
    hands[to] = [...hands[to]!, ...s.passes[x]!];
    s.received[to] = s.passes[x]!;
  }
  s.hands = hands;
  say(s, `hearts.log.passed.${PASS_DIR[(s.hand - 1) % 4]}`);
  startPlay(s);
  return true;
}

function legal(s: HeartsState, p: PlayerId): CardId[] {
  if (s.phase !== 'play' || s.toAct !== p) return [];
  const hand = s.hands[p]!;
  if (s.played === 0 && s.trick.length === 0) return hand.includes(TWO_CLUBS) ? [TWO_CLUBS] : hand;
  const ok = followable(hand, s.trick, (c) => s.broken || suitOf(c) !== HEARTS);
  // the first trick: no points dropped on it unless there's nothing else
  if (s.played === 0) {
    const clean = ok.filter((c) => heartPoints(c) === 0);
    if (clean.length) return clean;
  }
  return ok;
}

function score(s: HeartsState) {
  const points = Object.fromEntries(
    ids(s).map((p) => [p, (s.won[p] ?? []).reduce((a, c) => a + heartPoints(c), 0)]),
  );
  const moon = ids(s).find((p) => points[p] === 26) ?? null;
  for (const p of ids(s)) {
    const n = moon ? (p === moon ? 0 : 26) : points[p]!;
    s.scores[p] = (s.scores[p] ?? 0) + n;
  }
  s.last = { points, moon };
  if (moon) say(s, 'hearts.log.moon', { name: nameOf(s, moon) });
  s.toAct = null;
  s.phase = ids(s).some((p) => s.scores[p]! >= s.cfg.target) ? 'over' : 'handOver';
}

function play(s: HeartsState, p: PlayerId, c: CardId): boolean {
  if (!legal(s, p).includes(c)) return false;
  if (suitOf(c) === HEARTS) s.broken = true;
  const w = playCard(s, p, c);
  if (w) s.played++;
  if (s.trick.length === 0 && ids(s).every((x) => s.hands[x]!.length === 0)) score(s);
  return true;
}

/** an away player passes its three highest cards */
const autoPass = (hand: CardId[]) =>
  [...hand].sort((a, b) => heartPoints(b) - heartPoints(a) || rankOf(b) - rankOf(a)).slice(0, 3);

export interface HeartsView extends TrickViewBase {
  phase: HeartsState['phase'];
  passDir: PassDir;
  /** who has chosen their cards to pass */
  passedBy: PlayerId[];
  /** the viewer's chosen / received cards */
  myPass: CardId[] | null;
  received: CardId[] | null;
  broken: boolean;
  /** points taken this hand so far */
  handPoints: Record<PlayerId, number>;
  last: HeartsHandResult | null;
}

export const hearts: GameModule<HeartsConfig, HeartsState, HeartsAction, HeartsView> = {
  id: 'cards.hearts',
  family: 'card',
  meta: META['cards.hearts'],
  configSchema: heartsConfig,
  actionSchema: heartsAction,
  defaultConfig: heartsConfig.parse({}),
  setup(players, cfg, rng, opts) {
    const s: HeartsState = {
      local: opts.local,
      hostId: opts.hostId,
      players,
      cfg,
      hand: 0,
      dealer: rng.pick(players).id,
      hands: {},
      trick: [],
      lastTrick: null,
      lastWinner: null,
      toAct: null,
      trump: null,
      tricks: {},
      won: {},
      broken: false,
      log: [],
      phase: 'pass',
      passes: {},
      received: {},
      scores: Object.fromEntries(players.map((p) => [p.id, 0])),
      played: 0,
      last: null,
    };
    startHand(s, rng.shuffle(FULL_DECK));
    return s;
  },
  reduce(state, action, actor, ctx) {
    const s = clone(state);
    const host = s.local || actor === s.hostId;
    switch (action.type) {
      case 'pass': {
        if (s.phase !== 'pass' || s.passes[actor] !== null || !pass(s, actor, action.cards)) return state;
        return s;
      }
      case 'play': {
        const who = s.local ? s.toAct : actor;
        if (!who || !play(s, who, action.card)) return state;
        return s;
      }
      case 'nextHand': {
        if (s.phase !== 'handOver' || !host) return state;
        s.dealer = nextSeat(s, s.dealer);
        startHand(s, ctx.rng.shuffle(FULL_DECK));
        return s;
      }
      case 'end': {
        if (!host || s.phase === 'over') return state;
        s.phase = 'over';
        s.toAct = null;
        return s;
      }
      case '$timeout':
        return state;
    }
  },
  viewFor(s, viewer) {
    const me = viewer !== 'public' && s.players.some((p) => p.id === viewer) ? viewer : null;
    const handPoints = Object.fromEntries(
      ids(s).map((p) => [p, (s.won[p] ?? []).reduce((a, c) => a + heartPoints(c), 0)]),
    );
    return {
      ...baseView(s, viewer, {
        phase: s.phase,
        playable: (p) => legal(s, p),
        tag: (p) =>
          s.phase === 'pass'
            ? s.passes[p]
              ? { k: 'hearts.passedTag' }
              : null
            : handPoints[p]
              ? { k: 'hearts.pointsTag', p: { n: handPoints[p] } }
              : null,
        lead: () => false,
        scores: ids(s).map((p) => s.scores[p] ?? 0),
        teams: false,
        target: s.cfg.target,
      }),
      phase: s.phase,
      passDir: PASS_DIR[(s.hand - 1) % 4]!,
      passedBy: ids(s).filter((p) => !!s.passes[p]),
      myPass: me ? (s.passes[me] ?? null) : null,
      received: me && s.received[me] && s.played === 0 ? s.received[me] : null,
      broken: s.broken,
      handPoints,
      last: s.last,
    };
  },
  result(s): GameResult | null {
    if (s.phase !== 'over') return null;
    const low = Math.min(...ids(s).map((p) => s.scores[p]!));
    const winners = ids(s).filter((p) => s.scores[p] === low);
    const ranking = [...ids(s)].sort((a, b) => s.scores[a]! - s.scores[b]!);
    return {
      winners,
      title: { k: 'hearts.result', p: { name: winners.map((p) => nameOf(s, p)).join(' و ') } },
      lines: [{ k: 'hearts.resultLine', p: { n: low } }],
      scores: Object.fromEntries(ranking.slice(0, 3).map((p, i) => [p, 3 - i])),
      reveal: ranking.map((p) => ({ playerId: p, label: { k: 'hearts.points', p: { n: s.scores[p]! } } })),
    };
  },
  away(state, away) {
    let s = state;
    if (s.phase === 'pass') {
      const todo = away.filter((p) => s.passes[p] === null);
      if (!todo.length) return s;
      const next = clone(s);
      for (const p of todo) if (next.phase === 'pass') pass(next, p, autoPass(next.hands[p]!));
      s = next;
    }
    for (let i = 0; i < 60 && s.phase === 'play' && s.toAct && away.includes(s.toAct); i++) {
      const p = s.toAct;
      const next = clone(s);
      play(next, p, lowest(legal(next, p)));
      s = next;
    }
    return s;
  },
  pending: (s) =>
    !s.local
      ? []
      : s.phase === 'pass'
        ? ids(s).filter((p) => !s.passes[p])
        : s.phase === 'play' && s.toAct
          ? [s.toAct]
          : [],
  validate: (_c, n) => (n !== 4 ? { k: 'err.exactPlayers', p: { n: 4 } } : null),
  screens: { Setup: HeartsSetup, Play: HeartsPlay },
};
