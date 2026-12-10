import { useEffect, useState, type ReactNode } from 'react';
import type { PlayerId, PlayProps, SetupProps } from '@/core/engine/types';
import { useNum, useT, useTm } from '@/i18n';
import { play } from '@/lib/fx';
import { cn } from '@/ui/cn';
import { IconCrown, IconTrophy } from '@/ui/icons';
import { AnimatedNumber, Avatar, Badge, Button, Card, Notice, Segmented, Stepper } from '@/ui/kit';
import { PlayingCard, SuitIcon } from './PlayingCard';
import type { CardId } from './poker';
import type { HeartsAction, HeartsConfig, HeartsView } from './hearts';
import type { HokmAction, HokmConfig, HokmView } from './hokm';
import type { ShelemAction, ShelemConfig, ShelemView } from './shelem';
import type { SpadesAction, SpadesConfig, SpadesView } from './spades';
import type { TrickSeatView, TrickViewBase } from './tricks';

/**
 * The table for the trick-taking games (حکم، اسپیدز، شلم، دل): the other three seats around a felt
 * with the trick in the middle (play goes round counter-clockwise: the next seat sits at the start
 * side), the viewer's hand fanned at the bottom, scores on top. Each game adds its own panel (trump,
 * bids, the exchange, the pass) on the same frame.
 */

const TEAM_DOT = ['bg-team-a', 'bg-team-b'] as const;

// ------------------------------------------------------------------ setup

function TeamsPreview({ players }: { players?: { name: string }[] }) {
  const t = useT();
  if (!players || players.length !== 4) return null;
  return (
    <div
      className="bg-surface flex flex-col gap-2 rounded-[var(--radius-card)] p-4 text-sm"
      data-testid="teams-preview"
    >
      <span className="text-muted text-xs">{t('cards.teamsHint')}</span>
      {[0, 1].map((team) => (
        <div key={team} className="flex items-center gap-2">
          <span className={cn('size-3 shrink-0 rounded-full', TEAM_DOT[team])} aria-hidden />
          <b>{t('cards.teamN', { n: team + 1 })}</b>
          <span className="truncate">
            {players[team]!.name} · {players[team + 2]!.name}
          </span>
        </div>
      ))}
    </div>
  );
}

function TargetSetup<C extends { target: number }>({
  config,
  onChange,
  options,
  players,
  teams = true,
  hint,
}: SetupProps<C> & { options: number[]; teams?: boolean; hint: string }) {
  const t = useT();
  const num = useNum();
  return (
    <div className="flex flex-col gap-3">
      <Segmented
        label={t('cards.cfg.target')}
        value={String(config.target)}
        onChange={(v) => onChange({ ...config, target: Number(v) })}
        options={options.map((n) => ({ value: String(n), label: num(n) }))}
      />
      <p className="text-muted text-xs leading-6">{hint}</p>
      {teams && <TeamsPreview players={players} />}
    </div>
  );
}

export function HokmSetup(props: SetupProps<HokmConfig>) {
  const t = useT();
  return <TargetSetup {...props} options={[3, 5, 7]} hint={t('hokm.cfg.hint')} />;
}
export function SpadesSetup(props: SetupProps<SpadesConfig>) {
  const t = useT();
  return <TargetSetup {...props} options={[200, 300, 500]} hint={t('spades.cfg.hint')} />;
}
export function ShelemSetup(props: SetupProps<ShelemConfig>) {
  const t = useT();
  return <TargetSetup {...props} options={[500, 1000, 1165]} hint={t('shelem.cfg.hint')} />;
}
export function HeartsSetup(props: SetupProps<HeartsConfig>) {
  const t = useT();
  return <TargetSetup {...props} options={[50, 75, 100]} teams={false} hint={t('hearts.cfg.hint')} />;
}

// ------------------------------------------------------------------ pieces

function SeatTag({ seat, turn, compact }: { seat: TrickSeatView; turn: boolean; compact?: boolean }) {
  const t = useT();
  const tm = useTm();
  const num = useNum();
  return (
    <div
      className={cn(
        'flex max-w-full min-w-0 items-center gap-1.5 rounded-full bg-black/30 py-1 ps-1 pe-2.5 transition-[box-shadow] duration-200',
        turn && 'shadow-[0_0_0_2px_var(--accent)]',
      )}
      data-testid={`tseat-${seat.name}`}
    >
      <span className="relative shrink-0">
        <Avatar name={seat.name} size={compact ? 24 : 28} />
        {seat.team != null && (
          <span
            className={cn(
              'absolute -end-0.5 -bottom-0.5 size-2.5 rounded-full ring-2 ring-black/40',
              TEAM_DOT[seat.team],
            )}
            aria-hidden
          />
        )}
      </span>
      <span className="flex min-w-0 flex-col leading-tight">
        <span className="flex items-center gap-1 truncate text-xs font-bold">
          {seat.lead && <IconCrown size={12} className="shrink-0 text-[#f2c94c]" />}
          <span className="truncate">{seat.name}</span>
        </span>
        <span className="truncate text-[10px] text-white/70">
          {seat.tag ? tm(seat.tag) : t('cards.tricksN', { n: num(seat.tricks) })}
          {seat.tag && ` · ${num(seat.tricks)}`}
        </span>
      </span>
    </div>
  );
}

/** the felt: three seats round the trick, the viewer (or whoever acts) at the bottom */
function Table({ view, me, center }: { view: TrickViewBase; me: PlayerId | null; center: ReactNode }) {
  const t = useT();
  const anchor =
    view.seats.find((s) => s.id === me) ?? view.seats.find((s) => s.id === view.toAct) ?? view.seats[0]!;
  const at = (k: number) => view.seats[(anchor.seat + k) % view.seats.length]!;
  const showing = view.trick.length ? view.trick : (view.lastTrick ?? []);
  const old = view.trick.length === 0;
  const slot = (seat: TrickSeatView) => {
    const p = showing.find((x) => x.p === seat.id);
    const won = old && view.lastWinner === seat.id;
    return p ? (
      // the trick just taken stays on the table, dimmed, with the winning card lit
      <span
        key={`${view.hand}-${p.c}`}
        className={cn(
          'inline-block transition-[opacity,filter] duration-300',
          old && !won && 'opacity-40',
          won && 'drop-shadow-[0_0_10px_rgb(242_201_76/.75)]',
        )}
      >
        <PlayingCard card={p.c} deal={!old} />
      </span>
    ) : (
      <PlayingCard card={null} />
    );
  };
  const winner = old && view.lastWinner ? view.seats.find((s) => s.id === view.lastWinner) : null;
  return (
    <div
      className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] grid-rows-[auto_auto_auto] items-center gap-x-2 gap-y-2 rounded-[2rem] border-[5px] border-[#4a2e12] bg-[radial-gradient(ellipse_at_center,#1f8a4c_0%,#0f5c31_70%,#0b4426_100%)] p-2.5 text-white shadow-[inset_0_0_30px_rgba(0,0,0,.45)]"
      data-testid="trick-table"
    >
      {/* across: its card in the middle column, the name beside it */}
      <div className="col-start-2 row-start-1 flex justify-center">{slot(at(2))}</div>
      <div className="col-start-3 row-start-1 flex min-w-0 justify-center">
        <SeatTag seat={at(2)} turn={view.toAct === at(2).id} compact />
      </div>
      {/* next seat (play passes to it) on the start side, previous on the end side */}
      <div className="col-start-1 row-start-2 flex min-w-0 flex-col items-center gap-1.5">
        <SeatTag seat={at(1)} turn={view.toAct === at(1).id} compact />
        {slot(at(1))}
      </div>
      <div className="col-start-2 row-start-2 flex min-h-16 w-[5.5rem] flex-col items-center justify-center gap-1 text-center">
        {center}
        {winner && (
          <span className="animate-pop text-[11px] leading-4 text-white/85" data-testid="trick-winner">
            {t('cards.took', { name: winner.name })}
          </span>
        )}
      </div>
      <div className="col-start-3 row-start-2 flex min-w-0 flex-col items-center gap-1.5">
        <SeatTag seat={at(3)} turn={view.toAct === at(3).id} compact />
        {slot(at(3))}
      </div>
      <div className="col-start-2 row-start-3 flex justify-center">{slot(anchor)}</div>
      {anchor.id !== me && (
        <div className="col-start-1 row-start-3 flex min-w-0 justify-center">
          <SeatTag seat={anchor} turn={view.toAct === anchor.id} compact />
        </div>
      )}
    </div>
  );
}

function TrumpBadge({ suit }: { suit: number | null }) {
  const t = useT();
  if (suit == null) return <span className="text-[11px] text-white/60">{t('cards.noTrump')}</span>;
  return (
    <span className="flex flex-col items-center gap-0.5" data-testid="trump">
      <span className="grid size-10 place-items-center rounded-full bg-white text-[#16161d] shadow-md">
        <SuitIcon suit={suit} size={24} />
      </span>
      <span className="text-[11px] font-bold">{t('cards.trumpIs', { suit: t(`cards.suit.${suit}`) })}</span>
    </span>
  );
}

/** scores: two sides, or one row per player */
function Scores({ view }: { view: TrickViewBase }) {
  const t = useT();
  const num = useNum();
  if (view.teams)
    return (
      <div className="grid grid-cols-2 gap-2" data-testid="trick-scores">
        {[0, 1].map((team) => (
          <div key={team} className="bg-surface flex items-center gap-2 rounded-2xl px-3 py-2">
            <span className={cn('size-3 shrink-0 rounded-full', TEAM_DOT[team])} aria-hidden />
            <span className="flex min-w-0 flex-1 flex-col leading-tight">
              <span className="truncate text-xs font-semibold">
                {view.seats
                  .filter((s) => s.team === team)
                  .map((s) => s.name)
                  .join(' · ')}
              </span>
              <span className="text-muted text-[10px]">{t('cards.toTarget', { n: num(view.target) })}</span>
            </span>
            <AnimatedNumber value={view.scores[team]!} className="text-xl font-black" />
          </div>
        ))}
      </div>
    );
  return (
    <div className="grid grid-cols-4 gap-1.5" data-testid="trick-scores">
      {view.seats.map((s) => (
        <div key={s.id} className="bg-surface flex min-w-0 flex-col items-center rounded-2xl px-1 py-1.5">
          <span className="w-full truncate text-center text-[11px] font-semibold">{s.name}</span>
          <AnimatedNumber value={view.scores[s.seat]!} className="text-lg font-black" />
        </div>
      ))}
    </div>
  );
}

/**
 * the viewer's cards, fanned: overlapping columns that shrink with the screen. `pick` = how many
 * cards to select (pass / put back); otherwise a tap raises a playable card and a second tap plays it.
 */
function Hand({
  cards,
  playable,
  selected,
  onTap,
  hand,
}: {
  cards: CardId[];
  playable: CardId[] | 'all' | 'none';
  selected: CardId[];
  onTap: (c: CardId) => void;
  hand: number;
}) {
  const t = useT();
  const ok = (c: CardId) => (playable === 'all' ? true : playable === 'none' ? false : playable.includes(c));
  const n = cards.length;
  return (
    // fanned left to right like cards held in the hand (also in RTL), so every card shows its top-left index
    <div
      dir="ltr"
      className="grid justify-center pt-3"
      style={{
        gridTemplateColumns: `repeat(${Math.max(0, n - 1)}, minmax(0, ${n <= 6 ? '3.6rem' : '1.75rem'})) 3.25rem`,
      }}
      data-testid="my-cards"
      role="group"
      aria-label={t('cards.yourHand')}
    >
      {cards.map((c, i) => {
        const can = ok(c);
        const on = selected.includes(c);
        return (
          <button
            key={`${hand}-${c}`}
            type="button"
            disabled={!can}
            onClick={() => onTap(c)}
            aria-pressed={on}
            data-testid={`hand-card-${c}`}
            className={cn(
              'relative w-[3.25rem] transition-[transform,filter] duration-150 ease-[var(--ease-out)]',
              on && '[transform:translateY(-0.75rem)]',
              playable !== 'all' && !can && 'brightness-[.55]',
            )}
            style={{ zIndex: i }}
          >
            <PlayingCard card={c} />
          </button>
        );
      })}
    </div>
  );
}

function TurnLine({ view, me }: { view: TrickViewBase; me: PlayerId | null }) {
  const t = useT();
  if (!view.toAct) return null;
  const who = view.seats.find((s) => s.id === view.toAct)!;
  return view.toAct === me ? (
    <b className="text-accent animate-pop text-center" data-testid="your-turn">
      {t('cards.yourTurn')}
    </b>
  ) : (
    <span className="text-muted text-center text-sm">{t('cards.turnOf', { name: who.name })}</span>
  );
}

/** the play phase: the hand with tap-to-raise, tap-again (or the button) to play */
function PlayHand({ view, onPlay }: { view: TrickViewBase; onPlay: (c: CardId) => void }) {
  const t = useT();
  const [sel, setSel] = useState<CardId | null>(null);
  useEffect(() => setSel(null), [view.toAct, view.trick.length, view.hand]);
  useEffect(() => {
    if (view.playable.length) play('tap');
  }, [view.playable.length]);
  if (!view.myHand) return null;
  const mine = view.playable.length > 0;
  const go = (c: CardId) => {
    onPlay(c);
    play('tap');
    setSel(null);
  };
  return (
    <div className="flex flex-col gap-2">
      <Hand
        cards={view.myHand}
        playable={mine ? view.playable : 'all'}
        selected={sel != null ? [sel] : []}
        hand={view.hand}
        onTap={(c) => {
          if (!mine) return;
          if (sel === c) go(c);
          else setSel(c);
        }}
      />
      {mine && (
        <Button
          size="lg"
          disabled={sel == null}
          onClick={() => sel != null && go(sel)}
          data-testid="play-card"
        >
          {sel == null ? t('cards.pickCard') : t('cards.playCard')}
        </Button>
      )}
    </div>
  );
}

/** a multi-select of exactly `need` cards (hearts' pass, shelem's put-back) */
function useSelection(need: number, reset: unknown) {
  const [sel, setSel] = useState<CardId[]>([]);
  useEffect(() => setSel([]), [reset]);
  const toggle = (c: CardId) =>
    setSel((s) => (s.includes(c) ? s.filter((x) => x !== c) : s.length < need ? [...s, c] : s));
  return { sel, toggle, done: sel.length === need, clear: () => setSel([]) };
}

function SuitPicker({ onPick, value }: { onPick: (suit: number) => void; value?: number | null }) {
  const t = useT();
  return (
    <div className="grid grid-cols-4 gap-2" role="radiogroup" aria-label={t('cards.chooseTrump')}>
      {[0, 1, 3, 2].map((suit) => (
        <button
          key={suit}
          type="button"
          role="radio"
          aria-checked={value === suit}
          onClick={() => onPick(suit)}
          data-testid={`suit-${suit}`}
          className={cn(
            'pressable flex min-h-16 flex-col items-center justify-center gap-1 rounded-2xl bg-white text-[#16161d] shadow-sm',
            value === suit && 'ring-accent ring-[3px]',
          )}
        >
          <SuitIcon suit={suit} size={28} />
          <span className="text-xs font-bold">{t(`cards.suit.${suit}`)}</span>
        </button>
      ))}
    </div>
  );
}

function Log({ view }: { view: TrickViewBase }) {
  const tm = useTm();
  if (!view.log.length) return null;
  return (
    <div className="text-muted flex flex-col gap-0.5 text-xs" data-testid="trick-log">
      {[...view.log].reverse().map((m, i) => (
        <span key={`${view.log.length}-${i}`}>{tm(m)}</span>
      ))}
    </div>
  );
}

function Frame({
  view,
  me,
  isHost,
  center,
  panel,
  onPlay,
  onNext,
  onEnd,
  summary,
}: {
  view: TrickViewBase;
  me: PlayerId | null;
  isHost: boolean;
  center: ReactNode;
  panel?: ReactNode;
  onPlay: (c: CardId) => void;
  onNext: () => void;
  onEnd: () => void;
  summary?: ReactNode;
}) {
  const t = useT();
  const playing = view.phase === 'play';
  return (
    <div className="flex flex-col gap-3">
      <Scores view={view} />
      <Table view={view} me={me} center={center} />
      {view.phase === 'handOver' && (
        <Card className="border-success/50 flex flex-col gap-3 p-3" data-testid="hand-summary">
          {summary}
          {isHost ? (
            <Button
              size="lg"
              onClick={() => {
                onNext();
                play('reveal');
              }}
              data-testid="next-hand"
            >
              {t('cards.nextHand')}
            </Button>
          ) : (
            <span className="text-muted text-sm">{t('mafia.waitHost')}</span>
          )}
        </Card>
      )}
      {panel}
      {playing && <TurnLine view={view} me={me} />}
      {playing && <PlayHand view={view} onPlay={onPlay} />}
      <Log view={view} />
      {isHost && view.phase !== 'over' && (
        <Button variant="ghost" onClick={onEnd}>
          {t('cards.endGame')}
        </Button>
      )}
    </div>
  );
}

function Waiting({ name }: { name: string }) {
  const t = useT();
  return <Notice>{t('cards.waitingFor', { name })}</Notice>;
}

const nameIn = (view: TrickViewBase, id: PlayerId | null) => view.seats.find((s) => s.id === id)?.name ?? '';

function TeamLine({ view, team, children }: { view: TrickViewBase; team: number; children: ReactNode }) {
  return (
    <div className="flex items-center gap-2 text-sm">
      <span className={cn('size-3 shrink-0 rounded-full', TEAM_DOT[team])} aria-hidden />
      <span className="min-w-0 flex-1 truncate font-semibold">
        {view.seats
          .filter((s) => s.team === team)
          .map((s) => s.name)
          .join(' · ')}
      </span>
      {children}
    </div>
  );
}

function Delta({ n }: { n: number }) {
  const t = useT();
  const num = useNum();
  return (
    <b className={cn('tabular-nums', n > 0 ? 'text-success' : n < 0 ? 'text-danger' : 'text-muted')}>
      {n === 0 ? num(0) : t(n > 0 ? 'cards.plus' : 'cards.minus', { n: num(Math.abs(n)) })}
    </b>
  );
}

// ------------------------------------------------------------------ حکم

export function HokmPlay({ view, dispatch, me, isHost }: PlayProps<HokmView, HokmAction>) {
  const t = useT();
  const num = useNum();
  const amHakem = me === view.hakem;
  const panel =
    view.phase === 'trump' &&
    (amHakem ? (
      <Card className="flex flex-col gap-3 p-3" data-testid="trump-panel">
        <b>{t('hokm.chooseTrump')}</b>
        <span className="text-muted text-xs">{t('hokm.chooseTrumpHint')}</span>
        {view.myHand && (
          <Hand cards={view.myHand} playable="all" selected={[]} onTap={() => {}} hand={view.hand} />
        )}
        <SuitPicker
          onPick={(suit) => {
            dispatch({ type: 'trump', suit });
            play('reveal');
          }}
        />
      </Card>
    ) : (
      <Waiting name={t('hokm.hakemChoosing', { name: nameIn(view, view.hakem) })} />
    ));
  const last = view.last;
  return (
    <Frame
      view={view}
      me={me}
      isHost={isHost}
      center={<TrumpBadge suit={view.trump} />}
      panel={panel}
      onPlay={(card) => dispatch({ type: 'play', card })}
      onNext={() => dispatch({ type: 'nextHand' })}
      onEnd={() => dispatch({ type: 'end' })}
      summary={
        last && (
          <>
            <b className="flex items-center gap-2">
              <IconTrophy size={20} className="text-accent" />
              {last.kot === 'none' ? t('hokm.handWon') : t(`hokm.${last.kot}`)}
            </b>
            {[0, 1].map((team) => (
              <TeamLine key={team} view={view} team={team}>
                <span className="text-muted text-xs">
                  {t('cards.tricksN', { n: num(last.tricks[team]!) })}
                </span>
                <Delta n={team === last.team ? last.points : 0} />
              </TeamLine>
            ))}
          </>
        )
      }
    />
  );
}

// ------------------------------------------------------------------ اسپیدز

export function SpadesPlay({ view, dispatch, me, isHost }: PlayProps<SpadesView, SpadesAction>) {
  const t = useT();
  const num = useNum();
  const [bid, setBid] = useState(3);
  const myTurn = view.phase === 'bid' && view.toAct === me;
  const partnerBid = (() => {
    const mine = view.seats.find((s) => s.id === me);
    const partner = mine && view.seats.find((s) => s.team === mine.team && s.id !== me);
    return partner ? view.bids[partner.id] : null;
  })();
  const panel =
    view.phase === 'bid' &&
    (myTurn ? (
      <Card className="flex flex-col gap-3 p-3" data-testid="bid-panel">
        <b>{t('spades.yourBid')}</b>
        {partnerBid != null && (
          <span className="text-muted text-xs">
            {t('spades.partnerBid', { n: partnerBid === 0 ? t('spades.nil') : num(partnerBid) })}
          </span>
        )}
        <Stepper
          label={t('spades.tricks')}
          value={bid}
          min={0}
          max={13}
          format={(v) => (v === 0 ? t('spades.nil') : num(v))}
          onChange={setBid}
        />
        <span className="text-muted text-xs leading-5">{t('spades.nilHint')}</span>
        <Button
          size="lg"
          onClick={() => {
            dispatch({ type: 'bid', n: bid });
            play('tap');
          }}
          data-testid="bid-confirm"
        >
          {bid === 0 ? t('spades.bidNil') : t('spades.bidN', { n: num(bid) })}
        </Button>
      </Card>
    ) : (
      <Waiting name={nameIn(view, view.toAct)} />
    ));
  const last = view.last;
  return (
    <div className="flex flex-col gap-3">
      <Frame
        view={view}
        me={me}
        isHost={isHost}
        center={
          <span className="flex flex-col items-center gap-0.5">
            <TrumpBadge suit={0} />
            <span className="text-[10px] text-white/70">
              {view.broken ? t('spades.broken') : t('spades.notBroken')}
            </span>
          </span>
        }
        panel={
          <>
            {view.phase === 'bid' && view.myHand && (
              <Hand cards={view.myHand} playable="all" selected={[]} onTap={() => {}} hand={view.hand} />
            )}
            {panel}
          </>
        }
        onPlay={(card) => dispatch({ type: 'play', card })}
        onNext={() => dispatch({ type: 'nextHand' })}
        onEnd={() => dispatch({ type: 'end' })}
        summary={
          last && (
            <>
              {[0, 1].map((team) => (
                <TeamLine key={team} view={view} team={team}>
                  <span className="text-muted text-xs">
                    {t('spades.bidTook', { b: num(last.bid[team]!), n: num(last.took[team]!) })}
                  </span>
                  <Delta n={last.delta[team]!} />
                </TeamLine>
              ))}
              {last.nils.map((x) => (
                <span key={x.p} className="text-muted text-xs">
                  {t(x.made ? 'spades.nilMade' : 'spades.nilFailed', { name: nameIn(view, x.p) })}
                </span>
              ))}
              {last.bagPenalty.some(Boolean) && (
                <span className="text-danger text-xs">{t('spades.bagPenalty')}</span>
              )}
              <span className="text-muted text-xs">
                {t('spades.bags', { a: num(view.bags[0]), b: num(view.bags[1]) })}
              </span>
            </>
          )
        }
      />
    </div>
  );
}

// ------------------------------------------------------------------ شلم

export function ShelemPlay({ view, dispatch, me, isHost }: PlayProps<ShelemView, ShelemAction>) {
  const t = useT();
  const num = useNum();
  const [bid, setBid] = useState(view.minBid);
  const [trump, setTrump] = useState<number | null>(null);
  const put = useSelection(4, `${view.hand}-${view.phase}`);
  useEffect(() => setBid(view.minBid), [view.minBid]);
  const myBid = view.phase === 'bid' && view.toAct === me;
  const amHakem = view.phase === 'exchange' && me === view.hakem;

  let panel: ReactNode = null;
  if (view.phase === 'bid') {
    panel = (
      <>
        {view.myHand && (
          <Hand cards={view.myHand} playable="all" selected={[]} onTap={() => {}} hand={view.hand} />
        )}
        {myBid ? (
          <Card className="flex flex-col gap-3 p-3" data-testid="bid-panel">
            <b>
              {view.high == null
                ? t('shelem.noBidYet')
                : t('shelem.highBid', { n: num(view.high), name: nameIn(view, view.highBidder) })}
            </b>
            <Stepper
              label={t('shelem.yourBid')}
              value={Math.max(bid, view.minBid)}
              min={view.minBid}
              max={165}
              step={5}
              format={(v) => (v === 165 ? t('shelem.shelem') : num(v))}
              onChange={setBid}
            />
            <div className="grid grid-cols-2 gap-2">
              <Button
                variant="secondary"
                size="lg"
                onClick={() => {
                  dispatch({ type: 'pass' });
                  play('tap');
                }}
                data-testid="bid-pass"
              >
                {t('shelem.pass')}
              </Button>
              <Button
                size="lg"
                onClick={() => {
                  dispatch({ type: 'bid', n: Math.max(bid, view.minBid) });
                  play('tap');
                }}
                data-testid="bid-confirm"
              >
                {t('shelem.bidN', { n: num(Math.max(bid, view.minBid)) })}
              </Button>
            </div>
          </Card>
        ) : (
          <Waiting name={nameIn(view, view.toAct)} />
        )}
      </>
    );
  } else if (view.phase === 'exchange') {
    panel = amHakem ? (
      <Card className="flex flex-col gap-3 p-3" data-testid="exchange-panel">
        <b>{t('shelem.exchangeTitle', { n: num(view.bid) })}</b>
        <span className="text-muted text-xs">{t('shelem.exchangeHint', { n: num(put.sel.length) })}</span>
        {view.myHand && (
          <Hand cards={view.myHand} playable="all" selected={put.sel} onTap={put.toggle} hand={view.hand} />
        )}
        <span className="text-sm font-semibold">{t('cards.chooseTrump')}</span>
        <SuitPicker value={trump} onPick={setTrump} />
        <Button
          size="lg"
          disabled={!put.done || trump == null}
          onClick={() => {
            if (trump == null) return;
            dispatch({ type: 'exchange', discard: put.sel, trump });
            play('reveal');
          }}
          data-testid="exchange-confirm"
        >
          {t('shelem.exchangeGo')}
        </Button>
      </Card>
    ) : (
      <Waiting name={t('shelem.hakemExchanging', { name: nameIn(view, view.hakem) })} />
    );
  } else if (view.phase === 'play' && view.hakem) {
    panel = (
      <div className="grid grid-cols-2 gap-2 text-xs" data-testid="shelem-taken">
        {[0, 1].map((team) => (
          <div key={team} className="bg-surface flex items-center gap-2 rounded-xl px-3 py-1.5">
            <span className={cn('size-2.5 rounded-full', TEAM_DOT[team])} aria-hidden />
            <span className="text-muted flex-1">{t('shelem.takenNow')}</span>
            <b className="tabular-nums">{num(view.taken[team]!)}</b>
          </div>
        ))}
      </div>
    );
  }
  const last = view.last;
  return (
    <Frame
      view={view}
      me={me}
      isHost={isHost}
      center={
        <span className="flex flex-col items-center gap-1">
          <TrumpBadge suit={view.trump} />
          {view.hakem && view.phase !== 'bid' && (
            <Badge className="bg-black/35 px-2 text-[10px] text-white">
              {t('shelem.contract', { n: num(view.bid) })}
            </Badge>
          )}
        </span>
      }
      panel={panel}
      onPlay={(card) => dispatch({ type: 'play', card })}
      onNext={() => dispatch({ type: 'nextHand' })}
      onEnd={() => dispatch({ type: 'end' })}
      summary={
        last && (
          <>
            <b className="flex items-center gap-2">
              <IconTrophy size={20} className="text-accent" />
              {last.shelem
                ? t(last.made ? 'shelem.shelemMade' : 'shelem.shelemFailed')
                : t(last.made ? 'shelem.made' : 'shelem.failed', { n: num(last.bid) })}
            </b>
            {[0, 1].map((team) => (
              <TeamLine key={team} view={view} team={team}>
                <span className="text-muted text-xs">
                  {t('shelem.tookPoints', { n: num(last.took[team]!) })}
                </span>
                <Delta n={last.delta[team]!} />
              </TeamLine>
            ))}
          </>
        )
      }
    />
  );
}

// ------------------------------------------------------------------ دل

export function HeartsPlay({ view, dispatch, me, isHost }: PlayProps<HeartsView, HeartsAction>) {
  const t = useT();
  const num = useNum();
  const pick = useSelection(3, `${view.hand}-${view.phase}`);
  let panel: ReactNode = null;
  if (view.phase === 'pass') {
    const done = me ? view.passedBy.includes(me) : false;
    panel =
      me && !done ? (
        <Card className="flex flex-col gap-3 p-3" data-testid="pass-panel">
          <b>{t(`hearts.passTitle.${view.passDir}`)}</b>
          <span className="text-muted text-xs">{t('hearts.passHint', { n: num(pick.sel.length) })}</span>
          {view.myHand && (
            <Hand
              cards={view.myHand}
              playable="all"
              selected={pick.sel}
              onTap={pick.toggle}
              hand={view.hand}
            />
          )}
          <Button
            size="lg"
            disabled={!pick.done}
            onClick={() => {
              dispatch({ type: 'pass', cards: pick.sel });
              play('tap');
            }}
            data-testid="pass-confirm"
          >
            {t('hearts.passGo')}
          </Button>
        </Card>
      ) : (
        <Notice>{t('hearts.waitingPass', { n: num(4 - view.passedBy.length) })}</Notice>
      );
  } else if (view.phase === 'play' && view.received) {
    panel = (
      <div
        className="bg-surface flex items-center gap-2 rounded-2xl px-3 py-2 text-xs"
        data-testid="received"
      >
        <span className="text-muted flex-1">{t('hearts.received')}</span>
        {view.received.map((c) => (
          <PlayingCard key={c} card={c} size="xs" />
        ))}
      </div>
    );
  }
  const last = view.last;
  return (
    <Frame
      view={view}
      me={me}
      isHost={isHost}
      center={
        <span className="flex flex-col items-center gap-1">
          <span className="grid size-10 place-items-center rounded-full bg-white shadow-md">
            <SuitIcon suit={1} size={24} />
          </span>
          <span className="text-[10px] text-white/75">
            {view.broken ? t('hearts.broken') : t('hearts.notBroken')}
          </span>
        </span>
      }
      panel={panel}
      onPlay={(card) => dispatch({ type: 'play', card })}
      onNext={() => dispatch({ type: 'nextHand' })}
      onEnd={() => dispatch({ type: 'end' })}
      summary={
        last && (
          <>
            {last.moon && (
              <b className="flex items-center gap-2">
                <IconTrophy size={20} className="text-accent" />
                {t('hearts.moon', { name: nameIn(view, last.moon) })}
              </b>
            )}
            {view.seats.map((s) => {
              const n = last.moon ? (s.id === last.moon ? 0 : 26) : last.points[s.id]!;
              return (
                <div key={s.id} className="flex items-center gap-2 text-sm">
                  <Avatar name={s.name} size={24} />
                  <span className="min-w-0 flex-1 truncate font-semibold">{s.name}</span>
                  <Delta n={-n} />
                </div>
              );
            })}
          </>
        )
      }
    />
  );
}
