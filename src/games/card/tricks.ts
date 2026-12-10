import type { Msg, Player, PlayerId } from '@/core/engine/types';
import { rankOf, suitOf, type CardId } from './poker';

/**
 * Shared rules for the trick-taking games (حکم، اسپیدز، شلم، دل): four seats, partners sit across
 * (seats 0 & 2 against 1 & 3), everyone must follow the suit led, the highest trump or else the
 * highest card of the suit led takes the trick. Card ids are the poker ids: suit = ⌊id / 13⌋
 * (0 ♠, 1 ♥, 2 ♦, 3 ♣), rank = id % 13 (0 = 2 … 12 = ace).
 */

export const SPADES = 0;
export const HEARTS = 1;
export const DIAMONDS = 2;
export const CLUBS = 3;
export const SUIT_IDS = [SPADES, HEARTS, CLUBS, DIAMONDS] as const;

export const card = (suit: number, rank: number): CardId => suit * 13 + rank;
/** rank index of a card name: '2'…'10', 'J', 'Q', 'K', 'A' */
export const RANK = { TWO: 0, FIVE: 3, TEN: 8, QUEEN: 10, ACE: 12 } as const;

export interface Played {
  p: PlayerId;
  c: CardId;
}

/** state every trick game shares */
export interface TrickBase {
  local: boolean;
  hostId: PlayerId;
  players: Player[];
  /** hand number, from 1 */
  hand: number;
  dealer: PlayerId;
  hands: Record<PlayerId, CardId[]>;
  trick: Played[];
  /** the trick just taken (shown on the table until the next card is played) */
  lastTrick: Played[] | null;
  lastWinner: PlayerId | null;
  toAct: PlayerId | null;
  trump: number | null;
  /** tricks taken this hand */
  tricks: Record<PlayerId, number>;
  /** cards taken this hand (for card points) */
  won: Record<PlayerId, CardId[]>;
  /** a suit that may not be led until it has been played (spades / hearts "broken") */
  broken: boolean;
  log: Msg[];
}

export const ids = (s: TrickBase) => s.players.map((p) => p.id);
export const seatOf = (s: TrickBase, p: PlayerId) => ids(s).indexOf(p);
export const teamOf = (s: TrickBase, p: PlayerId) => seatOf(s, p) % 2;
export const nameOf = (s: TrickBase, p: PlayerId) => s.players.find((x) => x.id === p)?.name ?? p;
export const teamMembers = (s: TrickBase, team: number) => ids(s).filter((_, i) => i % 2 === team);
/** the seat after `p` (play goes round the table in seat order) */
export const nextSeat = (s: TrickBase, p: PlayerId, k = 1) => {
  const o = ids(s);
  return o[(o.indexOf(p) + k) % o.length]!;
};

/** sorted for holding: suits alternate colour (♠ ♥ ♣ ♦), high cards first within a suit */
export function sortHand(hand: CardId[]): CardId[] {
  const order = (c: CardId) => SUIT_IDS.indexOf(suitOf(c) as 0) * 13 + (12 - rankOf(c));
  return [...hand].sort((a, b) => order(a) - order(b));
}

/** deal `n` cards to each player, one at a time, starting after the dealer */
export function dealRound(s: TrickBase, deck: CardId[], n: number, from = nextSeat(s, s.dealer)) {
  for (let r = 0; r < n; r++)
    for (let k = 0; k < s.players.length; k++) {
      const p = nextSeat(s, from, k);
      (s.hands[p] ??= []).push(deck.shift()!);
    }
}

export function freshHand(s: TrickBase) {
  s.hands = {};
  s.trick = [];
  s.lastTrick = null;
  s.lastWinner = null;
  s.trump = null;
  s.broken = false;
  s.tricks = Object.fromEntries(ids(s).map((p) => [p, 0]));
  s.won = Object.fromEntries(ids(s).map((p) => [p, [] as CardId[]]));
}

/** the winner of a full trick */
export function trickWinner(trick: Played[], trump: number | null): PlayerId {
  const led = suitOf(trick[0]!.c);
  let best = trick[0]!;
  for (const x of trick.slice(1)) {
    const bs = suitOf(best.c);
    const xs = suitOf(x.c);
    const beats = xs === bs ? rankOf(x.c) > rankOf(best.c) : trump != null && xs === trump && bs !== trump;
    if (beats && (xs === led || xs === trump)) best = x;
  }
  return best.p;
}

/** cards `p` may play: follow the suit led when possible; `leadOk` limits what may be led */
export function followable(hand: CardId[], trick: Played[], leadOk?: (c: CardId) => boolean): CardId[] {
  if (trick.length === 0) {
    const ok = leadOk ? hand.filter(leadOk) : hand;
    return ok.length ? ok : hand;
  }
  const led = suitOf(trick[0]!.c);
  const same = hand.filter((c) => suitOf(c) === led);
  return same.length ? same : hand;
}

export function say(s: TrickBase, k: string, p?: Msg['p']) {
  s.log.push({ k, p });
  if (s.log.length > 20) s.log.shift();
}

/**
 * plays `c` for `p` (the caller has checked it's legal). When the trick is complete it's taken:
 * returns the winner (who leads next), otherwise null and the turn moves on.
 */
export function playCard(s: TrickBase, p: PlayerId, c: CardId): PlayerId | null {
  s.hands[p] = s.hands[p]!.filter((x) => x !== c);
  s.trick.push({ p, c });
  if (s.trick.length < s.players.length) {
    s.toAct = nextSeat(s, p);
    return null;
  }
  const w = trickWinner(s.trick, s.trump);
  s.tricks[w] = (s.tricks[w] ?? 0) + 1;
  s.won[w] = [...(s.won[w] ?? []), ...s.trick.map((x) => x.c)];
  s.lastTrick = s.trick;
  s.lastWinner = w;
  s.trick = [];
  s.toAct = w;
  return w;
}

export const teamTricks = (s: TrickBase, team: number) =>
  teamMembers(s, team).reduce((a, p) => a + (s.tricks[p] ?? 0), 0);

/** the suit a player holds most of (an away player's trump choice) */
export function longestSuit(hand: CardId[]): number {
  const n = [0, 0, 0, 0];
  for (const c of hand) n[suitOf(c)]! += rankOf(c) + 13;
  return n.indexOf(Math.max(...n));
}

/** the lowest card of a set (an away player's play) */
export const lowest = (cards: CardId[]) =>
  [...cards].sort((a, b) => rankOf(a) - rankOf(b) || suitOf(a) - suitOf(b))[0]!;

// ------------------------------------------------------------------ view

export interface TrickSeatView {
  id: PlayerId;
  name: string;
  seat: number;
  /** 0 / 1 for partnership games, null for every-player-for-themself */
  team: number | null;
  cards: number;
  tricks: number;
  /** a short tag under the name (a bid, "حاکم", passed …) */
  tag: Msg | null;
  lead: boolean;
}

export interface TrickViewBase {
  phase: string;
  hand: number;
  seats: TrickSeatView[];
  /** the viewer's cards (null for the shared screen / spectators) */
  myHand: CardId[] | null;
  /** the viewer may play one of these right now */
  playable: CardId[];
  trick: Played[];
  lastTrick: Played[] | null;
  lastWinner: PlayerId | null;
  toAct: PlayerId | null;
  trump: number | null;
  /** partnership totals [team of seats 0 & 2, team of seats 1 & 3], or per-player totals */
  scores: number[];
  teams: boolean;
  target: number;
  log: Msg[];
  local: boolean;
}

export function baseView(
  s: TrickBase,
  viewer: PlayerId | 'public',
  opts: {
    phase: string;
    playable: (p: PlayerId) => CardId[];
    tag: (p: PlayerId) => Msg | null;
    lead: (p: PlayerId) => boolean;
    scores: number[];
    teams: boolean;
    target: number;
  },
): TrickViewBase {
  const me = viewer !== 'public' && s.players.some((p) => p.id === viewer) ? viewer : null;
  return {
    phase: opts.phase,
    hand: s.hand,
    seats: s.players.map((p, i) => ({
      id: p.id,
      name: p.name,
      seat: i,
      team: opts.teams ? i % 2 : null,
      cards: s.hands[p.id]?.length ?? 0,
      tricks: s.tricks[p.id] ?? 0,
      tag: opts.tag(p.id),
      lead: opts.lead(p.id),
    })),
    myHand: me ? sortHand(s.hands[me] ?? []) : null,
    playable: me && s.toAct === me ? opts.playable(me) : [],
    trick: s.trick,
    lastTrick: s.lastTrick,
    lastWinner: s.lastWinner,
    toAct: s.toAct,
    trump: s.trump,
    scores: opts.scores,
    teams: opts.teams,
    target: opts.target,
    log: s.log.slice(-6),
    local: s.local,
  };
}
