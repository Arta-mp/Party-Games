import { z } from 'zod';
import { clone, type GameModule, type GameResult, type PlayerId } from '@/core/engine/types';
import { META } from '../meta';
import { HokmPlay, HokmSetup } from './trick-ui';
import { FULL_DECK, type CardId } from './poker';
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
  say,
  teamMembers,
  teamOf,
  teamTricks,
  type TrickBase,
  type TrickViewBase,
} from './tricks';

/**
 * «حکم»: four players in two partnerships. The حاکم sees their first five cards and names the trump
 * (حکم), then the rest is dealt (13 each) and the حاکم leads. The first side to take 7 tricks wins the
 * hand: 1 point, 2 for a کُت (7–0), 3 when the حاکم's side is کُت. The حاکم keeps the role while their
 * side wins, otherwise it passes to the next seat. First side to the target wins the game.
 */
export const hokmConfig = z.object({
  target: z.number().int().min(1).max(15).default(7),
});
export type HokmConfig = z.infer<typeof hokmConfig>;

export const hokmAction = z.discriminatedUnion('type', [
  z.object({ type: z.literal('trump'), suit: z.number().int().min(0).max(3) }),
  z.object({ type: z.literal('play'), card: z.number().int().min(0).max(51) }),
  z.object({ type: z.literal('nextHand') }),
  z.object({ type: z.literal('end') }),
]);
export type HokmAction = z.infer<typeof hokmAction>;

export interface HokmHandResult {
  team: number;
  points: number;
  kot: 'none' | 'kot' | 'hakemKot';
  tricks: [number, number];
}

export interface HokmState extends TrickBase {
  cfg: HokmConfig;
  phase: 'trump' | 'play' | 'handOver' | 'over';
  hakem: PlayerId;
  /** cards still to deal after the trump is named */
  stock: CardId[];
  scores: [number, number];
  last: HokmHandResult | null;
}

function startHand(s: HokmState, deck: CardId[]) {
  s.hand++;
  freshHand(s);
  s.dealer = s.hakem;
  // the حاکم gets five cards first and names the trump from them
  dealRound(s, deck, 5, s.hakem);
  s.stock = deck;
  s.phase = 'trump';
  s.toAct = s.hakem;
  s.last = null;
}

const legal = (s: HokmState, p: PlayerId) =>
  s.phase === 'play' && s.toAct === p ? followable(s.hands[p]!, s.trick) : [];

function finishHand(s: HokmState) {
  const t: [number, number] = [teamTricks(s, 0), teamTricks(s, 1)];
  const team = t[0] >= 7 ? 0 : 1;
  const hakemTeam = teamOf(s, s.hakem);
  const kot = t[1 - team] === 0 ? (team !== hakemTeam ? 'hakemKot' : 'kot') : 'none';
  const points = kot === 'hakemKot' ? 3 : kot === 'kot' ? 2 : 1;
  s.scores[team] += points;
  s.last = { team, points, kot, tricks: t };
  say(s, kot === 'none' ? 'hokm.log.hand' : `hokm.log.${kot}`, {
    name: teamMembers(s, team)
      .map((p) => nameOf(s, p))
      .join(' و '),
    n: points,
  });
  // the حاکم keeps the role while their side wins
  if (team !== hakemTeam) s.hakem = nextSeat(s, s.hakem);
  s.toAct = null;
  s.phase = s.scores[team] >= s.cfg.target ? 'over' : 'handOver';
}

function play(s: HokmState, p: PlayerId, c: CardId): boolean {
  if (!legal(s, p).includes(c)) return false;
  playCard(s, p, c);
  // the hand ends as soon as one side has 7 tricks
  if (s.trick.length === 0 && (teamTricks(s, 0) >= 7 || teamTricks(s, 1) >= 7)) finishHand(s);
  return true;
}

function chooseTrump(s: HokmState, suit: number) {
  s.trump = suit;
  say(s, `cards.log.trump.${suit}`, { name: nameOf(s, s.hakem) });
  dealRound(s, s.stock, 4, s.hakem);
  dealRound(s, s.stock, 4, s.hakem);
  s.stock = [];
  s.phase = 'play';
  s.toAct = s.hakem;
}

export interface HokmView extends TrickViewBase {
  phase: HokmState['phase'];
  hakem: PlayerId;
  last: HokmHandResult | null;
}

export const hokm: GameModule<HokmConfig, HokmState, HokmAction, HokmView> = {
  id: 'cards.hokm',
  family: 'card',
  meta: META['cards.hokm'],
  configSchema: hokmConfig,
  actionSchema: hokmAction,
  defaultConfig: hokmConfig.parse({}),
  setup(players, cfg, rng, opts) {
    const first = rng.pick(players).id;
    const s: HokmState = {
      local: opts.local,
      hostId: opts.hostId,
      players,
      cfg,
      hand: 0,
      dealer: first,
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
      phase: 'trump',
      hakem: first,
      stock: [],
      scores: [0, 0],
      last: null,
    };
    say(s, 'hokm.log.firstHakem', { name: nameOf(s, first) });
    startHand(s, rng.shuffle(FULL_DECK));
    return s;
  },
  reduce(state, action, actor, ctx) {
    const s = clone(state);
    const host = s.local || actor === s.hostId;
    const who = s.local ? s.toAct : actor;
    switch (action.type) {
      case 'trump': {
        if (s.phase !== 'trump' || who !== s.hakem) return state;
        chooseTrump(s, action.suit);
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
        tag: (p) => (p === s.hakem ? { k: 'hokm.hakem' } : null),
        lead: (p) => p === s.hakem,
        scores: s.scores,
        teams: true,
        target: s.cfg.target,
      }),
      phase: s.phase,
      hakem: s.hakem,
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
      if (next.phase === 'trump' && p === next.hakem) chooseTrump(next, longestSuit(next.hands[p]!));
      else if (next.phase === 'play') play(next, p, lowest(legal(next, p)));
      else break;
      s = next;
    }
    return s;
  },
  pending: (s) => (s.local && (s.phase === 'trump' || s.phase === 'play') && s.toAct ? [s.toAct] : []),
  validate: (_c, n) => (n !== 4 ? { k: 'err.exactPlayers', p: { n: 4 } } : null),
  screens: { Setup: HokmSetup, Play: HokmPlay },
};
