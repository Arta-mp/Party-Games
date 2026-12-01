import { describe, expect, it } from 'vitest';
import { Driver, expectNoLeak, makePlayers } from '@/test/harness';
import { holdem, type HoldemState, type HoldemView } from './card/holdem';
import type { HWState, HWView } from './hidden-word/core';
import { insider, type InsiderState } from './hidden-word/insider';
import { spyClassic } from './hidden-word/modes';
import { esmFamil, type EsmState } from './party/esmfamil';
import { liar, type LiarState } from './party/liar';
import { mostLikely, type MLState } from './party/mostlikely';
import { SPIN_MS, truthDare, type TDState } from './party/truthdare';
import type { MafiaState } from './social-deduction/core';
import { mafiaAuto } from './social-deduction/modes';
import { codewords, type CWState } from './team-board/codewords';
import { duet, type DuetState } from './team-board/duet';
import { pointsFor, spectrum, type SpecState } from './team-board/spectrum';
import { performerOf, type WGState, type WGView } from './word-guess/core';
import { drawing, type DrawState, type DrawView } from './word-guess/drawing';
import { charades, forbidden } from './word-guess/modes';
import { uniqueClue, type UniqueState } from './word-guess/unique';

const S = <T>(d: Driver) => d.runner.state as T;

describe('game options', () => {
  describe('hidden word', () => {
    const cfg = (extra: object) => ({ ...spyClassic.defaultConfig, roundSeconds: 0, ...extra });
    const toVote = (d: Driver) => {
      for (const p of d.ids()) d.act(p, { type: 'ack' });
      d.act('p1', { type: 'startVote' });
    };

    it('vote clock: the votes cast so far decide', () => {
      const d = new Driver(spyClassic, makePlayers(4), cfg({ voteSeconds: 30 }));
      toVote(d);
      expect((d.view('p1') as HWView).endsAt).toBe(d.now + 30_000);
      expect((d.view('p1') as HWView).timerTotal).toBe(30);
      d.act('p1', { type: 'vote', target: 'p2' });
      d.advance(30_000);
      const s = S<HWState>(d);
      expect(s.eliminated).toEqual(['p2']);
    });

    it('no tie re-vote: a tie ends a single-elimination game for the spies', () => {
      const d = new Driver(spyClassic, makePlayers(4), cfg({ tieRevote: false }));
      toVote(d);
      d.act('p1', { type: 'vote', target: 'p2' });
      d.act('p2', { type: 'vote', target: 'p1' });
      d.act('p3', { type: 'vote', target: 'p4' });
      d.act('p4', { type: 'vote', target: 'p3' });
      expect(S<HWState>(d).phase).toBe('over');
      expect(d.result()!.title.k).toBe('hw.result.spies');
    });

    it('spies can be stopped from guessing mid-round', () => {
      const d = new Driver(spyClassic, makePlayers(4), cfg({ spyCanGuess: false }));
      for (const p of d.ids()) d.act(p, { type: 'ack' });
      const spy = Object.entries(S<HWState>(d).assign).find(([, a]) => a.roleId === 'spy')![0];
      expect((d.view(spy) as HWView).me!.canDeclareGuess).toBe(false);
      d.noop(spy, { type: 'declareGuess' });
    });

    it('insider: the host can always be the guide', () => {
      for (const seed of [1, 2, 3, 4, 5]) {
        const d = new Driver(
          insider,
          makePlayers(5),
          { ...insider.defaultConfig, hostIsGuide: true },
          { seed },
        );
        expect(S<InsiderState>(d).guide).toBe('p1');
        expect(S<InsiderState>(d).insider).not.toBe('p1');
      }
    });
  });

  describe('word guess', () => {
    it('skips per turn are limited', () => {
      const d = new Driver(charades, makePlayers(4), { ...charades.defaultConfig, maxSkips: 2 });
      const perf = performerOf(S<WGState>(d)).player;
      d.act(perf, { type: 'start' });
      d.act(perf, { type: 'skip' });
      expect((d.view(perf) as WGView).skipsLeft).toBe(1);
      d.act(perf, { type: 'skip' });
      d.noop(perf, { type: 'skip' });
      d.act(perf, { type: 'correct' });
    });

    it('forbidden: card for the performer only, buzzer off', () => {
      const d = new Driver(forbidden, makePlayers(4), {
        ...forbidden.defaultConfig,
        opponentsSee: false,
        buzzer: true,
      });
      const s = S<WGState>(d);
      const perf = performerOf(s).player;
      d.act(perf, { type: 'start' });
      const other = s.teams[(performerOf(s).team + 1) % s.teams.length]![0]!;
      expect((d.view(other) as WGView).card).toBeNull();
      expect((d.view(perf) as WGView).card).not.toBeNull();
      // nobody else can read the forbidden words, so there is no buzzer
      expect((d.view(other) as WGView).allowBuzz).toBe(false);
    });

    it('drawing: the drawer picks one of three words, nobody else sees the options', () => {
      const d = new Driver(drawing, makePlayers(4), { ...drawing.defaultConfig, wordChoices: 3 });
      const drawer = S<DrawState>(d).order[0]!;
      d.act(drawer, { type: 'start' });
      expect(S<DrawState>(d).phase).toBe('choose');
      const opts = (d.view(drawer) as DrawView).options!;
      expect(opts).toHaveLength(3);
      for (const p of [...d.ids().filter((p) => p !== drawer), 'public' as const]) {
        const v = d.view(p) as DrawView;
        expect(v.options).toBeNull();
        expect(v.hint).toBeNull();
        expectNoLeak(v, opts, p);
      }
      d.act(drawer, { type: 'choose', index: 2 });
      expect(S<DrawState>(d).phase).toBe('draw');
      expect((d.view(drawer) as DrawView).word).toBe(opts[2]);
    });

    it('unique clue: a wrong guess burns the next card', () => {
      const d = new Driver(uniqueClue, makePlayers(4), { ...uniqueClue.defaultConfig, wrongCostsCard: true });
      const [g, ...rest] = S<UniqueState>(d).players.map((p) => p.id);
      const before = S<UniqueState>(d).words.length;
      rest.forEach((p, i) => d.act(p, { type: 'clue', text: `سرنخ${i}` }));
      d.act(g!, { type: 'guess', text: 'قطعاً-اشتباه' });
      d.act('p1', { type: 'next' });
      expect(S<UniqueState>(d).words).toHaveLength(before - 1);
      expect(S<UniqueState>(d).history).toHaveLength(2);
    });
  });

  describe('team board', () => {
    it('codewords: more black cards, and a clue clock that passes the turn', () => {
      const d = new Driver(codewords, makePlayers(4), {
        ...codewords.defaultConfig,
        assassins: 3,
        clueSeconds: 45,
      });
      const s = S<CWState>(d);
      expect(s.key.filter((k) => k === 'black')).toHaveLength(3);
      expect(s.key.filter((k) => k === 'neutral')).toHaveLength(5);
      expect(s.words).toHaveLength(25);
      const turn = s.turn;
      d.advance(45_000);
      expect(S<CWState>(d).turn).not.toBe(turn);
      expect(S<CWState>(d).phase).toBe('clue');
    });

    it('codewords: a tiny custom pack still makes a full board', () => {
      const pack = {
        id: 'tiny',
        nameFa: 'کوچک',
        kind: 'words' as const,
        items: ['یک', 'دو', 'سه'].map((word) => ({ word })),
      };
      const d = new Driver(codewords, makePlayers(4), {
        ...codewords.defaultConfig,
        packs: { builtin: [], custom: [pack] },
      });
      const words = S<CWState>(d).words;
      expect(words).toHaveLength(25);
      expect(new Set(words).size).toBe(25);
      expect(words).toEqual(expect.arrayContaining(['یک', 'دو', 'سه']));
    });

    it('duet: exact number of turns', () => {
      const d = new Driver(duet, makePlayers(2), { ...duet.defaultConfig, turns: 5 });
      expect(S<DuetState>(d).turnsLeft).toBe(5);
    });

    it('spectrum: zone width and no counter-bet', () => {
      expect(pointsFor(50, 55, 'normal')).toBe(3);
      expect(pointsFor(50, 55, 'wide')).toBe(4);
      expect(pointsFor(50, 64, 'narrow')).toBe(2);
      expect(pointsFor(50, 65, 'narrow')).toBe(0);
      const d = new Driver(spectrum, makePlayers(4), { ...spectrum.defaultConfig, counterBet: false });
      const s = S<SpecState>(d);
      const psychic = s.teams[0]![0]!;
      const mate = s.teams[0]![1]!;
      d.act(psychic, { type: 'clue', text: 'سرنخ' });
      d.act(mate, { type: 'lock' });
      expect(S<SpecState>(d).phase).toBe('reveal');
    });
  });

  describe('party', () => {
    it('esm-famil: custom points, letter check off', () => {
      const d = new Driver(esmFamil, makePlayers(2), {
        ...esmFamil.defaultConfig,
        columns: ['اسم', 'شهر', 'غذا'],
        points: { unique: 7, dup: 3, solo: 11 },
        checkLetter: false,
      });
      // answers that don't start with the letter still count when the check is off
      d.act('p1', { type: 'answers', answers: ['زهره', 'زنجان', 'زرشک‌پلو'] });
      d.act('p2', { type: 'answers', answers: ['زهره', 'یزد', ''] });
      d.advance(10 * 60_000);
      d.act('p1', { type: 'finishJudge' });
      const scores = S<EsmState>(d).roundScores!;
      expect(scores.p1).toEqual([3, 7, 11]);
      expect(scores.p2).toEqual([3, 7, 0]);
    });

    it('liar: point values and no funny vote', () => {
      const d = new Driver(liar, makePlayers(3), {
        ...liar.defaultConfig,
        truthPoints: 5,
        foolPoints: 2,
        funnyVote: false,
      });
      d.act('p1', { type: 'lie', text: 'دروغ یک' });
      d.act('p2', { type: 'lie', text: 'دروغ دو' });
      d.act('p3', { type: 'lie', text: 'دروغ سه' });
      const s = S<LiarState>(d);
      const truth = s.options.findIndex((o) => o.authors.length === 0);
      const p2lie = s.options.findIndex((o) => o.authors.includes('p2'));
      d.act('p1', { type: 'pick', option: truth });
      d.act('p2', { type: 'pick', option: truth });
      d.act('p3', { type: 'pick', option: p2lie });
      expect(S<LiarState>(d).scores).toEqual({ p1: 5, p2: 7, p3: 0 });
      d.noop('p1', { type: 'funny', option: p2lie });
    });

    it('most likely: no points, and the host can skip a question', () => {
      const d = new Driver(mostLikely, makePlayers(3), { ...mostLikely.defaultConfig, scoring: false });
      d.act('p1', { type: 'skipQ' });
      expect(S<MLState>(d).index).toBe(1);
      d.noop('p2', { type: 'skipQ' });
      for (const p of d.ids()) d.act(p, { type: 'vote', target: 'p1' });
      expect(S<MLState>(d).points).toEqual({ p1: 0, p2: 0, p3: 0 });
    });

    it('truth or dare: dare only, task clock, skipping costs a point', () => {
      const d = new Driver(truthDare, makePlayers(3), {
        ...truthDare.defaultConfig,
        choice: 'dare',
        skipPenalty: true,
        taskSeconds: 60,
      });
      d.act('p1', { type: 'spin' });
      const s = S<TDState>(d);
      expect(s.phase).toBe('task');
      expect(s.kind).toBe('dare');
      // the card was drawn as the bottle started spinning: its clock starts once the bottle stops
      expect(s.endsAt).toBe(d.now + SPIN_MS + 60_000);
      d.act('p1', { type: 'done', ok: false });
      expect(S<TDState>(d).points[s.current!]).toBe(-1);
    });
  });

  describe('mafia', () => {
    const six = (extra: object) =>
      new Driver(mafiaAuto, makePlayers(6), { ...mafiaAuto.defaultConfig, defense: false, ...extra });

    it('intro night: nobody acts, the town wakes to a quiet dawn', () => {
      const d = six({ introNight: true });
      for (const p of d.ids()) d.act(p, { type: 'ack' });
      const s = S<MafiaState>(d);
      expect(s.phase).toBe('dawn');
      expect(s.night).toBe(1);
      expect(s.alive).toHaveLength(6);
    });

    it('night clock: whoever hasn’t chosen sleeps', () => {
      const d = six({ nightSeconds: 40 });
      for (const p of d.ids()) d.act(p, { type: 'ack' });
      expect(S<MafiaState>(d).phase).toBe('night');
      d.act('p1', { type: 'night', ability: -1, target: null });
      d.advance(40_000);
      expect(S<MafiaState>(d).phase).not.toBe('night');
    });

    it('vote clock: the votes cast so far decide', () => {
      const d = six({ voteSeconds: 20 });
      for (const p of d.ids()) d.act(p, { type: 'ack' });
      for (const p of d.ids()) d.act(p, { type: 'night', ability: -1, target: null });
      d.act('p1', { type: 'continue' });
      d.act('p1', { type: 'startVote' });
      const alive = S<MafiaState>(d).alive;
      const target = alive.find((p) => p !== 'p1')!;
      d.act('p1', { type: 'vote', target });
      d.advance(20_000);
      expect(S<MafiaState>(d).lastLynch?.id).toBe(target);
    });
  });

  describe('poker', () => {
    it('antes go in the pot; blinds can grow linearly', () => {
      const d = new Driver(holdem, makePlayers(3), {
        ...holdem.defaultConfig,
        ante: 5,
        smallBlind: 10,
        blindLevelHands: 1,
        blindGrowth: 'linear',
      });
      const v = d.view('p1') as HoldemView;
      expect(v.ante).toBe(5);
      expect(v.pot).toBe(3 * 5 + 10 + 20);
      const total = Object.values(S<HoldemState>(d).stacks).reduce((a, b) => a + b, 0) + v.pot;
      expect(total).toBe(3000);
      d.act('p1', { type: 'end' });
    });
  });
});
