import { z } from 'zod';
import { clone, type GameModule, type GameResult, type PlayerId } from '@/core/engine/types';
import { META } from '../meta';
import { ShelemPlay, ShelemSetup } from './trick-ui';
import { FULL_DECK, rankOf, type CardId } from './poker';
import {
  baseView,
  dealRound,
  followable,
  freshHand,
  ids,
  longestSuit,
  lowest,
  nameOf,
  nextSeat,
  playCard,
  RANK,
  say,
  teamMembers,
  teamOf,
  type TrickBase,
  type TrickViewBase,
} from './tricks';

/**
 * «شلم»: partnerships, 12 cards each and four face down in the middle (خاک). An auction from 100 up in
 * fives (to 165 = شلم); the highest bidder becomes حاکم, takes the four middle cards, puts four back
 * and names the trump. Points: every trick 5, every 5 is worth 5, every 10 and ace 10; the four cards
 * put back count as one more trick for the حاکم's side (165 in all). A side that makes its bid scores
 * what it took (a شلم made counts double), otherwise it loses its bid; the other side always scores
 * what it took. First side to the target wins.
 */
export const SHELEM_MAX = 165;
export const shelemConfig = z.object({
  target: z.number().int().min(300).max(3000).default(1165),
});
export type ShelemConfig = z.infer<typeof shelemConfig>;

export const shelemAction = z.discriminatedUnion('type', [
  z.object({ type: z.literal('bid'), n: z.number().int().min(100).max(SHELEM_MAX) }),
  z.object({ type: z.literal('pass') }),
  z.object({
    type: z.literal('exchange'),
    discard: z.array(z.number().int().min(0).max(51)).length(4),
    trump: z.number().int().min(0).max(3),
  }),
  z.object({ type: z.literal('play'), card: z.number().int().min(0).max(51) }),
  z.object({ type: z.literal('nextHand') }),
  z.object({ type: z.literal('end') }),
]);
export type ShelemAction = z.infer<typeof shelemAction>;

/** card points: 5s → 5, 10s and aces → 10 */
export const cardPoints = (c: CardId) =>
  rankOf(c) === RANK.FIVE ? 5 : rankOf(c) === RANK.TEN || rankOf(c) === RANK.ACE ? 10 : 0;
const pointsOf = (cards: CardId[]) => cards.reduce((a, c) => a + cardPoints(c), 0);

export interface ShelemHandResult {
  hakemTeam: number;
  bid: number;
  took: [number, number];
  delta: [number, number];
  made: boolean;
  shelem: boolean;
}

export interface ShelemState extends TrickBase {
  cfg: ShelemConfig;
  phase: 'bid' | 'exchange' | 'play' | 'handOver' | 'over';
  widow: CardId[];
  /** the four cards the حاکم put back (counted for their side) */
  kitty: CardId[];
  high: number | null;
  highBidder: PlayerId | null;
  passed: PlayerId[];
  hakem: PlayerId | null;
  bid: number;
  scores: [number, number];
  last: ShelemHandResult | null;
}

function startHand(s: ShelemState, deck: CardId[]) {
  s.hand++;
  freshHand(s);
  dealRound(s, deck, 12);
  s.widow = deck.slice(0, 4);
  s.kitty = [];
  s.high = null;
  s.highBidder = null;
  s.passed = [];
  s.hakem = null;
  s.bid = 0;
  s.phase = 'bid';
  s.toAct = nextSeat(s, s.dealer);
  s.last = null;
}

export const minBid = (s: ShelemState) => (s.high == null ? 100 : s.high + 5);

function closeAuction(s: ShelemState, hakem: PlayerId) {
  s.hakem = hakem;
  s.bid = s.highBidder === hakem && s.high != null ? s.high : 100;
  say(s, 'shelem.log.hakem', { name: nameOf(s, hakem), n: s.bid });
  // the حاکم picks up the middle cards
  s.hands[hakem] = [...s.hands[hakem]!, ...s.widow];
  s.widow = [];
  s.phase = 'exchange';
  s.toAct = hakem;
}

/** next seat still in the auction */
function nextBidder(s: ShelemState, p: PlayerId): PlayerId {
  let q = nextSeat(s, p);
  while (s.passed.includes(q)) q = nextSeat(s, q);
  return q;
}

function bid(s: ShelemState, p: PlayerId, n: number): boolean {
  if (n < minBid(s) || n > SHELEM_MAX || n % 5 !== 0) return false;
  s.high = n;
  s.highBidder = p;
  say(s, 'shelem.log.bid', { name: nameOf(s, p), n });
  if (n === SHELEM_MAX) closeAuction(s, p);
  else s.toAct = nextBidder(s, p);
  return true;
}

function pass(s: ShelemState, p: PlayerId) {
  s.passed.push(p);
  say(s, 'shelem.log.pass', { name: nameOf(s, p) });
  const left = ids(s).filter((x) => !s.passed.includes(x));
  // when three have passed the last one takes it (at 100 if nobody bid)
  if (left.length === 1) closeAuction(s, left[0]!);
  else s.toAct = nextBidder(s, p);
}

function exchange(s: ShelemState, p: PlayerId, discard: CardId[], trump: number): boolean {
  const hand = s.hands[p]!;
  if (new Set(discard).size !== 4 || !discard.every((c) => hand.includes(c))) return false;
  s.hands[p] = hand.filter((c) => !discard.includes(c));
  s.kitty = discard;
  s.trump = trump;
  say(s, `cards.log.trump.${trump}`, { name: nameOf(s, p) });
  s.phase = 'play';
  s.toAct = p;
  return true;
}

const legal = (s: ShelemState, p: PlayerId) =>
  s.phase === 'play' && s.toAct === p ? followable(s.hands[p]!, s.trick) : [];

/** points each side has taken so far this hand */
export function taken(s: ShelemState): [number, number] {
  const t: [number, number] = [0, 0];
  for (const p of ids(s)) t[teamOf(s, p)] += pointsOf(s.won[p] ?? []) + 5 * (s.tricks[p] ?? 0);
  if (s.hakem && s.kitty.length) t[teamOf(s, s.hakem)] += pointsOf(s.kitty) + 5;
  return t;
}

function score(s: ShelemState) {
  const hakemTeam = teamOf(s, s.hakem!);
  const took = taken(s);
  const made = took[hakemTeam] >= s.bid;
  const shelem = s.bid === SHELEM_MAX;
  const delta: [number, number] = [0, 0];
  delta[hakemTeam] = made ? took[hakemTeam] * (shelem ? 2 : 1) : -s.bid * (shelem ? 2 : 1);
  delta[1 - hakemTeam] = took[1 - hakemTeam];
  s.scores[0] += delta[0];
  s.scores[1] += delta[1];
  s.last = { hakemTeam, bid: s.bid, took, delta, made, shelem };
  s.toAct = null;
  s.dealer = nextSeat(s, s.dealer);
  const top = Math.max(...s.scores);
  s.phase = top >= s.cfg.target && s.scores[0] !== s.scores[1] ? 'over' : 'handOver';
}

function play(s: ShelemState, p: PlayerId, c: CardId): boolean {
  if (!legal(s, p).includes(c)) return false;
  playCard(s, p, c);
  if (s.trick.length === 0 && ids(s).every((x) => s.hands[x]!.length === 0)) score(s);
  return true;
}

/** an away player: passes the auction; as حاکم keeps its longest suit as trump and puts back four low cards */
function autoExchange(s: ShelemState, p: PlayerId) {
  const trump = longestSuit(s.hands[p]!);
  const keep = (c: CardId) => (Math.floor(c / 13) === trump || cardPoints(c) > 0 ? 100 : 0) + rankOf(c);
  const order = [...s.hands[p]!].sort((a, b) => keep(a) - keep(b));
  exchange(s, p, order.slice(0, 4), trump);
}

export interface ShelemView extends TrickViewBase {
  phase: ShelemState['phase'];
  high: number | null;
  highBidder: PlayerId | null;
  minBid: number;
  passed: PlayerId[];
  hakem: PlayerId | null;
  bid: number;
  /** points taken this hand per side */
  taken: [number, number];
  last: ShelemHandResult | null;
}

export const shelem: GameModule<ShelemConfig, ShelemState, ShelemAction, ShelemView> = {
  id: 'cards.shelem',
  family: 'card',
  meta: META['cards.shelem'],
  configSchema: shelemConfig,
  actionSchema: shelemAction,
  defaultConfig: shelemConfig.parse({}),
  setup(players, cfg, rng, opts) {
    const s: ShelemState = {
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
      phase: 'bid',
      widow: [],
      kitty: [],
      high: null,
      highBidder: null,
      passed: [],
      hakem: null,
      bid: 0,
      scores: [0, 0],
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
        if (s.phase !== 'bid' || !who || who !== s.toAct || !bid(s, who, action.n)) return state;
        return s;
      }
      case 'pass': {
        if (s.phase !== 'bid' || !who || who !== s.toAct) return state;
        pass(s, who);
        return s;
      }
      case 'exchange': {
        if (s.phase !== 'exchange' || !who || who !== s.hakem) return state;
        if (!exchange(s, who, action.discard, action.trump)) return state;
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
          p === s.hakem
            ? { k: 'shelem.hakemTag', p: { n: s.bid } }
            : s.phase === 'bid' && s.passed.includes(p)
              ? { k: 'shelem.passTag' }
              : s.phase === 'bid' && p === s.highBidder
                ? { k: 'shelem.bidTag', p: { n: s.high! } }
                : null,
        lead: (p) => p === s.hakem,
        scores: s.scores,
        teams: true,
        target: s.cfg.target,
      }),
      phase: s.phase,
      high: s.high,
      highBidder: s.highBidder,
      minBid: minBid(s),
      passed: s.passed,
      hakem: s.hakem,
      bid: s.bid,
      taken: taken(s),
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
      if (next.phase === 'bid') pass(next, p);
      else if (next.phase === 'exchange') autoExchange(next, p);
      else if (next.phase === 'play') play(next, p, lowest(legal(next, p)));
      else break;
      s = next;
    }
    return s;
  },
  pending: (s) =>
    s.local && (s.phase === 'bid' || s.phase === 'exchange' || s.phase === 'play') && s.toAct
      ? [s.toAct]
      : [],
  validate: (_c, n) => (n !== 4 ? { k: 'err.exactPlayers', p: { n: 4 } } : null),
  screens: { Setup: ShelemSetup, Play: ShelemPlay },
};
