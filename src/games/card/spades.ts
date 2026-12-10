import { z } from 'zod';
import { clone, type GameModule, type GameResult, type PlayerId } from '@/core/engine/types';
import { META } from '../meta';
import { SpadesPlay, SpadesSetup } from './trick-ui';
import { FULL_DECK, rankOf, suitOf, type CardId } from './poker';
import {
  baseView,
  dealRound,
  followable,
  freshHand,
  ids,
  lowest,
  nameOf,
  nextSeat,
  playCard,
  say,
  SPADES,
  teamMembers,
  teamOf,
  type TrickBase,
  type TrickViewBase,
} from './tricks';

/**
 * «اسپیدز»: partnerships, spades are always trump. Everyone bids how many tricks they'll take (0 =
 * نیل, nil). A side that makes its bid scores 10 a trick bid plus 1 for each extra trick (a «کیسه»,
 * bag; every 10 bags cost 100); a side that falls short loses 10 a trick bid. Nil: +100 or −100.
 * Spades can't be led until one has been played. First side to the target wins.
 */
export const spadesConfig = z.object({
  target: z.number().int().min(100).max(1000).default(500),
});
export type SpadesConfig = z.infer<typeof spadesConfig>;

export const spadesAction = z.discriminatedUnion('type', [
  z.object({ type: z.literal('bid'), n: z.number().int().min(0).max(13) }),
  z.object({ type: z.literal('play'), card: z.number().int().min(0).max(51) }),
  z.object({ type: z.literal('nextHand') }),
  z.object({ type: z.literal('end') }),
]);
export type SpadesAction = z.infer<typeof spadesAction>;

export interface SpadesHandResult {
  delta: [number, number];
  bid: [number, number];
  took: [number, number];
  /** nil bidders and whether they made it */
  nils: { p: PlayerId; made: boolean }[];
  /** a side lost 100 for ten bags */
  bagPenalty: [boolean, boolean];
}

export interface SpadesState extends TrickBase {
  cfg: SpadesConfig;
  phase: 'bid' | 'play' | 'handOver' | 'over';
  bids: Record<PlayerId, number | null>;
  scores: [number, number];
  bags: [number, number];
  last: SpadesHandResult | null;
}

function startHand(s: SpadesState, deck: CardId[]) {
  s.hand++;
  freshHand(s);
  s.trump = SPADES;
  dealRound(s, deck, 13);
  s.bids = Object.fromEntries(ids(s).map((p) => [p, null]));
  s.phase = 'bid';
  s.toAct = nextSeat(s, s.dealer);
  s.last = null;
}

const legal = (s: SpadesState, p: PlayerId) =>
  s.phase === 'play' && s.toAct === p
    ? followable(s.hands[p]!, s.trick, (c) => s.broken || suitOf(c) !== SPADES)
    : [];

function score(s: SpadesState) {
  const r: SpadesHandResult = {
    delta: [0, 0],
    bid: [0, 0],
    took: [0, 0],
    nils: [],
    bagPenalty: [false, false],
  };
  for (const team of [0, 1] as const) {
    let bid = 0;
    let took = 0;
    let bags = 0;
    for (const p of teamMembers(s, team)) {
      const b = s.bids[p] ?? 0;
      const t = s.tricks[p] ?? 0;
      if (b === 0) {
        // nil: ±100; the nil bidder's tricks don't help the partner, they're bags
        const made = t === 0;
        r.nils.push({ p, made });
        r.delta[team] += made ? 100 : -100;
        bags += t;
      } else {
        bid += b;
        took += t;
      }
    }
    r.bid[team] = bid;
    r.took[team] = took;
    if (bid > 0) {
      if (took >= bid) {
        r.delta[team] += 10 * bid + (took - bid);
        bags += took - bid;
      } else r.delta[team] -= 10 * bid;
    }
    s.bags[team] += bags;
    if (s.bags[team] >= 10) {
      s.bags[team] -= 10;
      r.delta[team] -= 100;
      r.bagPenalty[team] = true;
    }
    s.scores[team] += r.delta[team];
  }
  s.last = r;
  s.toAct = null;
  const top = Math.max(...s.scores);
  s.phase = top >= s.cfg.target && s.scores[0] !== s.scores[1] ? 'over' : 'handOver';
  s.dealer = nextSeat(s, s.dealer);
}

function bid(s: SpadesState, p: PlayerId, n: number) {
  s.bids[p] = n;
  say(s, n === 0 ? 'spades.log.nil' : 'spades.log.bid', { name: nameOf(s, p), n });
  if (ids(s).every((x) => s.bids[x] != null)) {
    s.phase = 'play';
    s.toAct = nextSeat(s, s.dealer);
  } else s.toAct = nextSeat(s, p);
}

function play(s: SpadesState, p: PlayerId, c: CardId): boolean {
  if (!legal(s, p).includes(c)) return false;
  if (suitOf(c) === SPADES) s.broken = true;
  playCard(s, p, c);
  if (s.trick.length === 0 && ids(s).every((x) => s.hands[x]!.length === 0)) score(s);
  return true;
}

/** an away player's bid: a rough count of sure tricks */
function guessBid(hand: CardId[]): number {
  const high = hand.filter((c) => rankOf(c) >= 11 || (suitOf(c) === SPADES && rankOf(c) >= 9)).length;
  return Math.max(1, Math.min(13, high));
}

export interface SpadesView extends TrickViewBase {
  phase: SpadesState['phase'];
  bids: Record<PlayerId, number | null>;
  bags: [number, number];
  broken: boolean;
  last: SpadesHandResult | null;
}

export const spades: GameModule<SpadesConfig, SpadesState, SpadesAction, SpadesView> = {
  id: 'cards.spades',
  family: 'card',
  meta: META['cards.spades'],
  configSchema: spadesConfig,
  actionSchema: spadesAction,
  defaultConfig: spadesConfig.parse({}),
  setup(players, cfg, rng, opts) {
    const s: SpadesState = {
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
      trump: SPADES,
      tricks: {},
      won: {},
      broken: false,
      log: [],
      phase: 'bid',
      bids: {},
      scores: [0, 0],
      bags: [0, 0],
      last: null,
    };
    startHand(s, rng.shuffle(FULL_DECK));
    return s;
  },
  reduce(state, action, actor, ctx) {
    const s = clone(state);
    const host = s.local || actor === s.hostId;
    const who = s.local ? s.toAct : actor;
    switch (action.type) {
      case 'bid': {
        if (s.phase !== 'bid' || !who || who !== s.toAct) return state;
        bid(s, who, action.n);
        return s;
      }
      case 'play': {
        if (!who || !play(s, who, action.card)) return state;
        return s;
      }
      case 'nextHand': {
        if (s.phase !== 'handOver' || !host) return state;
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
    return {
      ...baseView(s, viewer, {
        phase: s.phase,
        playable: (p) => legal(s, p),
        tag: (p) =>
          s.bids[p] == null
            ? null
            : s.bids[p] === 0
              ? { k: 'spades.nil' }
              : { k: 'spades.bidTag', p: { n: s.bids[p]! } },
        lead: (p) => p === s.dealer,
        scores: s.scores,
        teams: true,
        target: s.cfg.target,
      }),
      phase: s.phase,
      bids: s.bids,
      bags: s.bags,
      broken: s.broken,
      last: s.last,
    };
  },
  result(s): GameResult | null {
    if (s.phase !== 'over') return null;
    const team = s.scores[0] === s.scores[1] ? null : s.scores[0] > s.scores[1] ? 0 : 1;
    const winners = team == null ? [] : teamMembers(s, team);
    return {
      winners,
      title:
        team == null
          ? { k: 'cards.draw' }
          : { k: 'cards.teamWon', p: { name: winners.map((p) => nameOf(s, p)).join(' و ') } },
      lines: [{ k: 'cards.finalScore', p: { a: s.scores[0], b: s.scores[1] } }],
      scores: Object.fromEntries(winners.map((p) => [p, 2])),
      reveal: ids(s).map((p) => ({
        playerId: p,
        label: { k: 'cards.teamPoints', p: { t: teamOf(s, p) + 1, n: s.scores[teamOf(s, p)] } },
      })),
    };
  },
  away(state, away) {
    let s = state;
    for (let i = 0; i < 60 && s.toAct && away.includes(s.toAct); i++) {
      const p = s.toAct;
      const next = clone(s);
      if (next.phase === 'bid') bid(next, p, guessBid(next.hands[p]!));
      else if (next.phase === 'play') play(next, p, lowest(legal(next, p)));
      else break;
      s = next;
    }
    return s;
  },
  pending: (s) => (s.local && (s.phase === 'bid' || s.phase === 'play') && s.toAct ? [s.toAct] : []),
  validate: (_c, n) => (n !== 4 ? { k: 'err.exactPlayers', p: { n: 4 } } : null),
  screens: { Setup: SpadesSetup, Play: SpadesPlay },
};
