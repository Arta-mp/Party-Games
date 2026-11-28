import { describe, expect, it } from 'vitest';
import type { PlayerId } from '@/core/engine/types';
import { deepFreeze, Driver, makePlayers } from '@/test/harness';
import { holdem, type HoldemState } from './card/holdem';
import { spyClassic } from './hidden-word/modes';
import type { HWState } from './hidden-word/core';
import { insider, type InsiderState } from './hidden-word/insider';
import { liar, type LiarState } from './party/liar';
import { mostLikely, type MLState } from './party/mostlikely';
import { truthDare, type TDState } from './party/truthdare';
import { mafiaAuto } from './social-deduction/modes';
import type { MafiaState } from './social-deduction/core';
import { codewords, type CWState } from './team-board/codewords';
import { duet, type DuetState } from './team-board/duet';
import { spectrum, type SpecState } from './team-board/spectrum';
import { performerOf, type WGState } from './word-guess/core';
import { drawing, type DrawState } from './word-guess/drawing';
import { charades } from './word-guess/modes';
import { uniqueClue, type UniqueState } from './word-guess/unique';

/** the host marks players away; frozen state proves the hook is pure */
function away(d: Driver, ids: PlayerId[]) {
  deepFreeze(d.runner.state);
  return d.runner.setAway(ids, d.now);
}
const S = <T>(d: Driver) => d.runner.state as T;

describe('away players (online: left or dropped) never stall a game', () => {
  it('hidden word: the reveal and the vote stop waiting for them', () => {
    const d = new Driver(spyClassic, makePlayers(4), { ...spyClassic.defaultConfig, roundSeconds: 0 });
    for (const p of ['p1', 'p2', 'p3']) d.act(p, { type: 'ack' });
    expect(S<HWState>(d).phase).toBe('reveal');
    expect(away(d, ['p4'])).toBe(true);
    expect(S<HWState>(d).phase).toBe('discuss');
    // nothing changes on the next tick
    expect(away(d, ['p4'])).toBe(false);
    d.act('p1', { type: 'startVote' });
    d.act('p1', { type: 'vote', target: 'p2' });
    d.act('p2', { type: 'vote', target: 'p3' });
    d.act('p3', { type: 'vote', target: 'p2' });
    expect(S<HWState>(d).phase).not.toBe('vote');
  });

  it('hidden word: an away guesser loses the guess', () => {
    const d = new Driver(spyClassic, makePlayers(4), { ...spyClassic.defaultConfig, roundSeconds: 0 });
    for (const p of d.ids()) d.act(p, { type: 'ack' });
    const spy = Object.entries(S<HWState>(d).assign).find(([, a]) => a.roleId === 'spy')![0];
    d.act(spy, { type: 'declareGuess' });
    expect(S<HWState>(d).phase).toBe('guess');
    away(d, [spy]);
    expect(S<HWState>(d).phase).toBe('over');
    expect(d.result()!.title.k).toBe('hw.result.citizens');
  });

  it('insider: the reveal goes on without them', () => {
    const d = new Driver(insider, makePlayers(4));
    for (const p of ['p1', 'p2', 'p3']) d.act(p, { type: 'ack' });
    away(d, ['p4']);
    expect(S<InsiderState>(d).phase).toBe('search');
  });

  it('mafia: away players sleep through the night and the vote goes on', () => {
    const d = new Driver(mafiaAuto, makePlayers(6), { ...mafiaAuto.defaultConfig, defense: false });
    for (const p of ['p1', 'p2', 'p3', 'p4', 'p5']) d.act(p, { type: 'ack' });
    away(d, ['p6']);
    expect(S<MafiaState>(d).phase).toBe('night');
    for (const p of ['p1', 'p2', 'p3', 'p4', 'p5']) d.act(p, { type: 'night', ability: -1, target: null });
    expect(S<MafiaState>(d).phase).toBe('dawn');
    d.act('p1', { type: 'continue' });
    d.act('p1', { type: 'startVote' });
    for (const p of ['p1', 'p2', 'p3', 'p4']) d.act(p, { type: 'vote', target: '$skip' });
    expect(S<MafiaState>(d).phase).toBe('vote');
    d.act('p5', { type: 'vote', target: '$skip' });
    expect(['night', 'over']).toContain(S<MafiaState>(d).phase);
  });

  it('word guess: an away performer’s turn is skipped', () => {
    const d = new Driver(charades, makePlayers(4));
    const first = performerOf(S<WGState>(d)).player;
    away(d, [first]);
    const s = S<WGState>(d);
    expect(s.phase).toBe('ready');
    expect(performerOf(s).player).not.toBe(first);
  });

  it('drawing: an away drawer is skipped', () => {
    const d = new Driver(drawing, makePlayers(3));
    const drawer = S<DrawState>(d).order[0]!;
    away(d, [drawer]);
    expect(S<DrawState>(d).turn).toBe(1);
  });

  it('unique clue: missing clues and an away guesser are skipped', () => {
    const d = new Driver(uniqueClue, makePlayers(4));
    const [g, a, b, c] = S<UniqueState>(d).players.map((p) => p.id) as [string, string, string, string];
    d.act(a, { type: 'clue', text: 'دریا' });
    d.act(b, { type: 'clue', text: 'ساحل' });
    away(d, [c]);
    expect(S<UniqueState>(d).phase).toBe('guess');
    away(d, [c, g]);
    expect(S<UniqueState>(d).phase).toBe('result');
  });

  it('codewords: an away captain hands the key card to a teammate', () => {
    const d = new Driver(codewords, makePlayers(4));
    const s = S<CWState>(d);
    const cap = s.captains[s.turn];
    away(d, [cap]);
    const after = S<CWState>(d);
    expect(after.captains[s.turn]).not.toBe(cap);
    expect(after.teams[s.turn]).toContain(after.captains[s.turn]);
    expect(after.phase).toBe('clue');
  });

  it('duet: an away partner loses the turn', () => {
    const d = new Driver(duet, makePlayers(2));
    const s = S<DuetState>(d);
    away(d, [s.players[s.giver]]);
    expect(S<DuetState>(d).turnsLeft).toBe(s.turnsLeft - 1);
  });

  it('spectrum: an away psychic’s round goes to the next one', () => {
    const d = new Driver(spectrum, makePlayers(4));
    const s = S<SpecState>(d);
    const psychic = s.teams[0]![0]!;
    away(d, [psychic]);
    expect(S<SpecState>(d).round).toBe(1);
  });

  it('liar & most likely: nobody waits for them', () => {
    const l = new Driver(liar, makePlayers(3));
    l.act('p1', { type: 'lie', text: 'دروغ یک' });
    l.act('p2', { type: 'lie', text: 'دروغ دو' });
    away(l, ['p3']);
    expect(S<LiarState>(l).phase).toBe('pick');

    const m = new Driver(mostLikely, makePlayers(3));
    m.act('p1', { type: 'vote', target: 'p2' });
    m.act('p2', { type: 'vote', target: 'p1' });
    away(m, ['p3']);
    expect(S<MLState>(m).phase).toBe('reveal');
  });

  it('truth or dare: the spinner skips away players', () => {
    const d = new Driver(truthDare, makePlayers(4));
    away(d, ['p2', 'p3']);
    for (let i = 0; i < 10; i++) {
      d.act('p1', { type: 'spin' });
      expect(['p1', 'p4']).toContain(S<TDState>(d).current);
      d.act('p1', { type: 'choose', kind: 'truth' });
      d.act('p1', { type: 'done', ok: true });
    }
    // the chosen player goes away mid-turn: spin again
    const e = new Driver(truthDare, makePlayers(3));
    e.act('p1', { type: 'spin' });
    const cur = S<TDState>(e).current!;
    if (cur !== 'p1') {
      away(e, [cur]);
      expect(S<TDState>(e).phase).toBe('spin');
    }
  });

  it('poker: an away player checks or folds', () => {
    const d = new Driver(holdem, makePlayers(3));
    const who = S<HoldemState>(d).toAct!;
    away(d, [who]);
    const s = S<HoldemState>(d);
    expect(s.toAct).not.toBe(who);
    expect(s.lastAction[who] === 'fold' || s.lastAction[who] === 'check').toBe(true);
  });

  it('a player who comes back is waited for again', () => {
    const d = new Driver(mostLikely, makePlayers(4));
    away(d, ['p4']);
    expect(away(d, [])).toBe(true);
    for (const p of ['p1', 'p2', 'p3']) d.act(p, { type: 'vote', target: 'p1' });
    expect(S<MLState>(d).phase).toBe('vote');
  });
});
