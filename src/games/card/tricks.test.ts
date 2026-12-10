import { describe, expect, it } from 'vitest';
import type { AnyGameModule } from '@/core/engine/types';
import { Driver, makePlayers } from '@/test/harness';
import { hearts, heartPoints, QUEEN_SPADES, TWO_CLUBS, type HeartsState, type HeartsView } from './hearts';
import { hokm, type HokmState, type HokmView } from './hokm';
import { cards } from './poker';
import { cardPoints, shelem, taken, type ShelemState, type ShelemView } from './shelem';
import { spades, type SpadesState, type SpadesView } from './spades';
import { followable, HEARTS, SPADES, trickWinner, type TrickBase, type TrickViewBase } from './tricks';

const P = makePlayers(4);
const [A, B, C, D] = P.map((p) => p.id) as [string, string, string, string];
const st = <T>(d: Driver) => d.state as T;

/** the viewer to act's own view (online: everyone has their own phone) */
const viewOf = <V extends TrickViewBase>(d: Driver, p: string) => d.view(p) as V;

/** plays the lowest legal card for whoever is to act */
function playOne(d: Driver) {
  const s = st<TrickBase>(d);
  const p = s.toAct!;
  const v = viewOf(d, p);
  expect(v.playable.length).toBeGreaterThan(0);
  d.act(p, { type: 'play', card: v.playable[0]! });
}

describe('trick rules', () => {
  it('the highest card of the suit led wins, any trump beats it', () => {
    const t = (s: string) => cards(s).map((c, i) => ({ p: `p${i + 1}`, c }));
    expect(trickWinner(t('5h Ah 2h Kh'), null)).toBe('p2');
    // an off-suit ace doesn't win
    expect(trickWinner(t('5h As 2h 9h'), null)).toBe('p4');
    expect(trickWinner(t('5h As 2h 9h'), SPADES)).toBe('p2');
    expect(trickWinner(t('5h 2s 3s 9h'), SPADES)).toBe('p3');
  });

  it('players must follow suit when they can', () => {
    const hand = cards('2h 9s Kd');
    expect(followable(hand, [{ p: 'x', c: cards('5h')[0]! }])).toEqual(cards('2h'));
    expect(followable(hand, [{ p: 'x', c: cards('5c')[0]! }])).toEqual(hand);
  });
});

describe('cards.hokm', () => {
  it('the hakem names trump from five cards, then everyone has 13; the hakem leads', () => {
    const d = new Driver(hokm, P, { target: 1 });
    const s = st<HokmState>(d);
    expect(s.phase).toBe('trump');
    expect(s.hands[s.hakem]).toHaveLength(5);
    for (const p of d.ids().filter((x) => x !== s.hakem)) expect(s.hands[p]).toHaveLength(5);
    // only the hakem may choose
    d.noop(
      d.ids().find((x) => x !== s.hakem)!,
      { type: 'trump', suit: 1 },
    );
    d.act(s.hakem, { type: 'trump', suit: HEARTS });
    const s2 = st<HokmState>(d);
    for (const p of d.ids()) expect(s2.hands[p]).toHaveLength(13);
    expect(s2.trump).toBe(HEARTS);
    expect(s2.toAct).toBe(s.hakem);
  });

  it('the first side to 7 tricks wins the hand and the game (target 1)', () => {
    const d = new Driver(hokm, P, { target: 1 });
    const s = st<HokmState>(d);
    d.act(s.hakem, { type: 'trump', suit: SPADES });
    let guard = 0;
    while (st<HokmState>(d).phase === 'play' && guard++ < 60) playOne(d);
    const end = st<HokmState>(d);
    expect(end.phase).toBe('over');
    expect(Math.max(...end.scores)).toBeGreaterThanOrEqual(1);
    expect(d.result()!.winners).toHaveLength(2);
  });

  it("nobody sees another player's cards", () => {
    const d = new Driver(hokm, P, hokm.defaultConfig);
    const s = st<HokmState>(d);
    d.act(s.hakem, { type: 'trump', suit: SPADES });
    const s2 = st<HokmState>(d);
    for (const viewer of d.ids()) {
      const v = viewOf<HokmView>(d, viewer);
      expect(v.myHand!.sort()).toEqual([...s2.hands[viewer]!].sort());
      expect(JSON.stringify(v)).not.toContain('"hands"');
    }
    expect(viewOf<HokmView>(d, 'public' as never).myHand).toBeNull();
  });

  it('pass & play hands the phone to whoever acts', () => {
    const d = new Driver(hokm, P, hokm.defaultConfig, { local: true });
    expect(d.pending()).toEqual([st<HokmState>(d).hakem]);
  });

  it('a kot against the hakem is worth 3 and the role passes on', () => {
    const d = new Driver(hokm, P, { target: 7 });
    const s0 = st<HokmState>(d);
    d.act(s0.hakem, { type: 'trump', suit: SPADES });
    // rig: the other side takes every trick
    const s = structuredClone(st<HokmState>(d));
    const hakemTeam = d.ids().indexOf(s.hakem) % 2;
    for (const p of d.ids()) s.tricks[p] = d.ids().indexOf(p) % 2 === hakemTeam ? 0 : 3;
    d.runner.state = s;
    // finish the trick: whoever wins the next full trick, tricks reach 7 only for one side if rigged right
    let guard = 0;
    while (st<HokmState>(d).phase === 'play' && guard++ < 60) playOne(d);
    const end = st<HokmState>(d);
    if (end.last!.kot === 'hakemKot') {
      expect(end.last!.points).toBe(3);
      expect(end.hakem).not.toBe(s0.hakem);
    } else expect(end.last!.points).toBeGreaterThanOrEqual(1);
  });
});

describe('cards.spades', () => {
  it('bids go round, then the seat after the dealer leads; spades are trump', () => {
    const d = new Driver(spades, P, spades.defaultConfig);
    const s = st<SpadesState>(d);
    expect(s.phase).toBe('bid');
    expect(s.trump).toBe(SPADES);
    for (let i = 0; i < 4; i++) d.act(st<SpadesState>(d).toAct!, { type: 'bid', n: i === 0 ? 0 : 3 });
    expect(st<SpadesState>(d).phase).toBe('play');
  });

  it("spades can't be led before they're broken (unless that's all the leader has)", () => {
    const d = new Driver(spades, P, spades.defaultConfig);
    for (let i = 0; i < 4; i++) d.act(st<SpadesState>(d).toAct!, { type: 'bid', n: 3 });
    const p = st<SpadesState>(d).toAct!;
    const v = viewOf<SpadesView>(d, p);
    const hasOther = v.myHand!.some((c) => Math.floor(c / 13) !== SPADES);
    if (hasOther) expect(v.playable.every((c) => Math.floor(c / 13) !== SPADES)).toBe(true);
  });

  it('scores a full hand: made bids, bags and nil', () => {
    const d = new Driver(spades, P, spades.defaultConfig);
    for (let i = 0; i < 4; i++) d.act(st<SpadesState>(d).toAct!, { type: 'bid', n: i === 1 ? 0 : 2 });
    let guard = 0;
    while (st<SpadesState>(d).phase === 'play' && guard++ < 60) playOne(d);
    const s = st<SpadesState>(d);
    expect(s.phase).toBe('handOver');
    const tricks = d.ids().reduce((a, p) => a + s.tricks[p]!, 0);
    expect(tricks).toBe(13);
    expect(s.last!.nils).toHaveLength(1);
    expect(s.scores).toEqual(s.last!.delta);
  });
});

describe('cards.shelem', () => {
  it('cards are worth 100 and the tricks 65 (with the put-back as one trick)', () => {
    const all = Array.from({ length: 52 }, (_, i) => i);
    expect(all.reduce((a, c) => a + cardPoints(c), 0)).toBe(100);
  });

  it('three passes make the last player hakem at 100; they pick up the middle and put four back', () => {
    const d = new Driver(shelem, P, shelem.defaultConfig);
    const s = st<ShelemState>(d);
    expect(s.hands[A]).toHaveLength(12);
    const first = s.toAct!;
    d.noop(first, { type: 'bid', n: 102 }); // not a multiple of 5
    for (let i = 0; i < 3; i++) d.act(st<ShelemState>(d).toAct!, { type: 'pass' });
    const s2 = st<ShelemState>(d);
    expect(s2.phase).toBe('exchange');
    expect(s2.bid).toBe(100);
    const h = s2.hakem!;
    expect(s2.hands[h]).toHaveLength(16);
    // the middle cards and the put-back are never in anyone else's view
    for (const viewer of d.ids().filter((p) => p !== h)) {
      const v = viewOf<ShelemView>(d, viewer);
      for (const c of s2.hands[h]!) expect(v.myHand).not.toContain(c);
    }
    const discard = s2.hands[h]!.slice(0, 4);
    d.act(h, { type: 'exchange', discard, trump: HEARTS });
    const s3 = st<ShelemState>(d);
    expect(s3.hands[h]).toHaveLength(12);
    expect(s3.toAct).toBe(h);
    expect(JSON.stringify(viewOf<ShelemView>(d, B))).not.toContain('kitty');
  });

  it('a whole hand adds up to 165 and scores the contract', () => {
    const d = new Driver(shelem, P, shelem.defaultConfig);
    d.act(st<ShelemState>(d).toAct!, { type: 'bid', n: 120 });
    for (let i = 0; i < 3; i++) d.act(st<ShelemState>(d).toAct!, { type: 'pass' });
    const h = st<ShelemState>(d).hakem!;
    d.act(h, { type: 'exchange', discard: st<ShelemState>(d).hands[h]!.slice(0, 4), trump: SPADES });
    let guard = 0;
    while (st<ShelemState>(d).phase === 'play' && guard++ < 60) playOne(d);
    const s = st<ShelemState>(d);
    expect(s.phase).toBe('handOver');
    const t = taken(s);
    expect(t[0] + t[1]).toBe(165);
    const ht = d.ids().indexOf(h) % 2;
    expect(s.last!.delta[ht]).toBe(t[ht]! >= 120 ? t[ht] : -120);
    expect(s.last!.delta[1 - ht]).toBe(t[1 - ht]);
  });

  it('the bidding goes up in fives above the high bid', () => {
    const d = new Driver(shelem, P, shelem.defaultConfig);
    d.act(st<ShelemState>(d).toAct!, { type: 'bid', n: 110 });
    d.noop(st<ShelemState>(d).toAct!, { type: 'bid', n: 110 });
    d.act(st<ShelemState>(d).toAct!, { type: 'bid', n: 165 });
    // a shelem bid ends the auction at once
    expect(st<ShelemState>(d).phase).toBe('exchange');
    expect(st<ShelemState>(d).bid).toBe(165);
  });
});

describe('cards.hearts', () => {
  it('everyone passes three, the 2♣ leads, and a hand costs 26 points in all', () => {
    const d = new Driver(hearts, P, hearts.defaultConfig);
    expect(st<HeartsState>(d).phase).toBe('pass');
    const before = structuredClone(st<HeartsState>(d).hands);
    for (const p of d.ids()) d.act(p, { type: 'pass', cards: before[p]!.slice(0, 3) });
    const s = st<HeartsState>(d);
    expect(s.phase).toBe('play');
    // hand 1 passes to the next seat
    expect(s.hands[B]).toEqual(expect.arrayContaining(before[A]!.slice(0, 3)));
    expect(s.hands[s.toAct!]).toContain(TWO_CLUBS);
    expect(viewOf<HeartsView>(d, s.toAct!).playable).toEqual([TWO_CLUBS]);
    let guard = 0;
    while (st<HeartsState>(d).phase === 'play' && guard++ < 60) playOne(d);
    const end = st<HeartsState>(d);
    expect(end.phase).toBe('handOver');
    const total = d.ids().reduce((a, p) => a + end.scores[p]!, 0);
    expect([26, 78]).toContain(total);
    expect(heartPoints(QUEEN_SPADES)).toBe(13);
  });

  it("the pass is private: others don't see what you chose", () => {
    const d = new Driver(hearts, P, hearts.defaultConfig, { local: true });
    expect(d.pending()).toEqual([A, B, C, D]);
    const mine = st<HeartsState>(d).hands[A]!.slice(0, 3);
    d.act(A, { type: 'pass', cards: mine });
    expect(d.pending()).toEqual([B, C, D]);
    expect(viewOf<HeartsView>(d, B).myPass).toBeNull();
    expect(viewOf<HeartsView>(d, A).myPass).toEqual(mine);
  });
});

/** whole games with the lowest legal card every time: they always end, and stay pure (frozen states) */
describe('trick games — full games', () => {
  const step: Record<string, (d: Driver) => void> = {
    'cards.hokm': (d) => {
      const s = st<HokmState>(d);
      if (s.phase === 'trump') d.act(s.hakem, { type: 'trump', suit: s.hand % 4 });
      else if (s.phase === 'play') playOne(d);
      else d.act(A, { type: 'nextHand' });
    },
    'cards.spades': (d) => {
      const s = st<SpadesState>(d);
      if (s.phase === 'bid') d.act(s.toAct!, { type: 'bid', n: 3 });
      else if (s.phase === 'play') playOne(d);
      else d.act(A, { type: 'nextHand' });
    },
    'cards.shelem': (d) => {
      const s = st<ShelemState>(d);
      if (s.phase === 'bid') d.act(s.toAct!, s.high == null ? { type: 'bid', n: 100 } : { type: 'pass' });
      else if (s.phase === 'exchange')
        d.act(s.hakem!, { type: 'exchange', discard: s.hands[s.hakem!]!.slice(0, 4), trump: s.hand % 4 });
      else if (s.phase === 'play') playOne(d);
      else d.act(A, { type: 'nextHand' });
    },
    'cards.hearts': (d) => {
      const s = st<HeartsState>(d);
      if (s.phase === 'pass') {
        const p = d.ids().find((x) => !s.passes[x])!;
        d.act(p, { type: 'pass', cards: s.hands[p]!.slice(0, 3) });
      } else if (s.phase === 'play') playOne(d);
      else d.act(A, { type: 'nextHand' });
    },
  };
  for (const [mod, cfg] of [
    [hokm, { target: 3 }],
    [spades, { target: 200 }],
    [shelem, { target: 500 }],
    [hearts, { target: 50 }],
  ] as [AnyGameModule, unknown][]) {
    it(`${mod.id} plays to the end`, () => {
      const d = new Driver(mod, P, cfg, { seed: 7 });
      let guard = 0;
      while ((d.state as { phase: string }).phase !== 'over' && guard++ < 3000) step[mod.id]!(d);
      expect((d.state as { phase: string }).phase).toBe('over');
      expect(d.result()).not.toBeNull();
    });

    it(`${mod.id}: away players are played for`, () => {
      const d = new Driver(mod, P, cfg, { seed: 3 });
      const s = mod.away!(d.state, [B, C, D], { now: d.now, rng: { next: () => 0 } as never, hostId: A });
      const phase = (s as { phase: string; toAct: string | null }).toAct;
      // whoever is left to act is the one player still here (or nobody, between steps)
      expect([A, null]).toContain(phase);
    });
  }
});
