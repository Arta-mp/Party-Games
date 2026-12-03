import { m } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import type { PlayProps, SetupProps } from '@/core/engine/types';
import { useNum, useT } from '@/i18n';
import { play } from '@/lib/fx';
import { cn } from '@/ui/cn';
import { prefersReducedMotion } from '@/ui/motion';
import {
  Avatar,
  Badge,
  Button,
  Card,
  Chip,
  Notice,
  Segmented,
  Stepper,
  TextField,
  Timer,
  Toggle,
} from '@/ui/kit';
import { CATEGORIES, SPIN_MS, type TDAction, type TDConfig, type TDView } from './truthdare';
import { TotalsTable } from './shared-ui';
import { IconCheck, IconFlame, IconMessage, IconPencil } from '@/ui/icons';

export function TruthDareSetup({ config, onChange }: SetupProps<TDConfig>) {
  const t = useT();
  const num = useNum();
  return (
    <div className="flex flex-col gap-3">
      <span className="text-muted text-sm font-bold">{t('td.cfg.level')}</span>
      <div className="flex flex-wrap gap-2" data-testid="td-categories">
        {CATEGORIES.map((c) => {
          const on = config.categories.includes(c);
          return (
            <Chip
              key={c}
              on={on}
              testId={`td-cat-${c}`}
              onClick={() => {
                const next = on ? config.categories.filter((x) => x !== c) : [...config.categories, c];
                if (next.length) onChange({ ...config, categories: next });
              }}
            >
              {t(`td.level.${c}`)}
            </Chip>
          );
        })}
      </div>
      {config.categories.includes('adult') && <Notice tone="warn">{t('td.adultNote')}</Notice>}
      <Stepper
        label={t('td.cfg.turns')}
        value={config.turns}
        min={2}
        max={60}
        onChange={(turns) => onChange({ ...config, turns })}
      />
      <Segmented
        label={t('td.cfg.choice')}
        value={config.choice ?? 'both'}
        onChange={(choice) => onChange({ ...config, choice })}
        options={(['both', 'truth', 'dare', 'random'] as const).map((c) => ({
          value: c,
          label: t(`td.choice.${c}`),
        }))}
      />
      <Stepper
        label={t('td.cfg.taskTime')}
        value={config.taskSeconds ?? 0}
        min={0}
        max={300}
        step={15}
        format={(v) => (v ? t('common.seconds', { n: num(v) }) : t('common.noTimer'))}
        onChange={(taskSeconds) => onChange({ ...config, taskSeconds })}
      />
      <Toggle
        label={t('td.cfg.skipPenalty')}
        checked={config.skipPenalty ?? false}
        onChange={(skipPenalty) => onChange({ ...config, skipPenalty })}
      />
    </div>
  );
}

/** where the bottle ends up for a spin: a few full turns forward, then the chosen player's seat (same on every phone) */
function landingAngle(from: number, seat: number, count: number, spinId: number): number {
  const sector = 360 / count;
  // a little off-centre inside the seat, so it doesn't look mechanical (derived from spinId: identical everywhere)
  const jitter = (((spinId * 7919) % 100) / 100 - 0.5) * sector * 0.3;
  const target = seat * sector + jitter;
  const turns = 4 + (spinId % 3);
  const base = from - (((from % 360) + 360) % 360);
  let to = base + turns * 360 + target;
  while (to < from + 3 * 360) to += 360;
  return to;
}

function Bottle() {
  return (
    <svg viewBox="0 0 40 130" className="h-full w-auto drop-shadow-[0_6px_10px_rgb(0_0_0/0.45)]" aria-hidden>
      <defs>
        <linearGradient id="td-glass" x1="0" x2="1">
          <stop offset="0" stopColor="#0f5132" />
          <stop offset="0.45" stopColor="#2f9e6a" />
          <stop offset="1" stopColor="#0c3f27" />
        </linearGradient>
      </defs>
      {/* cap (the end that points at the player) */}
      <rect x="14" y="2" width="12" height="9" rx="2.5" fill="#e6b54a" />
      {/* neck */}
      <path
        d="M15 11h10v26c0 5 9 10 9 19v62a8 8 0 0 1-8 8H14a8 8 0 0 1-8-8V56c0-9 9-14 9-19z"
        fill="url(#td-glass)"
      />
      {/* label */}
      <rect x="8" y="74" width="24" height="26" rx="3" fill="#f5efe0" opacity="0.92" />
      <rect x="12" y="82" width="16" height="3" rx="1.5" fill="#c0392b" opacity="0.8" />
      <rect x="12" y="89" width="11" height="2.5" rx="1.25" fill="#0f5132" opacity="0.6" />
      {/* glass highlight */}
      <path d="M11 60c0-6 4-10 6-12v66a5 5 0 0 1-5-5z" fill="#fff" opacity="0.18" />
    </svg>
  );
}

/**
 * Spin the bottle: the players sit around a table and the bottle in the middle turns until its cap
 * points at the chosen one. It animates only when a new spin happens (a new `spinId`), never on other
 * updates of the round, and simply points at the current player when the screen (re)opens.
 */
function BottleWheel({ view, onSpinning }: { view: TDView; onSpinning: (on: boolean) => void }) {
  const t = useT();
  const { current, spinId, players } = view;
  const seat = Math.max(
    0,
    players.findIndex((p) => p.id === current),
  );
  const count = Math.max(players.length, 1);
  const sector = 360 / count;
  const [rotation, setRotation] = useState(() => (current ? seat * sector : 0));
  const [spinning, setSpinning] = useState(false);
  const seen = useRef(spinId);
  const lastTick = useRef(-1);
  const bottle = useRef<HTMLDivElement>(null);
  const notify = useRef(onSpinning);
  notify.current = onSpinning;

  // The spin itself runs as a hardware-accelerated transform animation (compositor thread, so it stays
  // smooth even when the page is busy). The tick sound only *reads* the bottle's on-screen angle once
  // per frame, instead of driving the animation from JavaScript.
  useEffect(() => {
    if (!spinning) return;
    let raf = 0;
    const loop = () => {
      const el = bottle.current;
      if (el) {
        const m = getComputedStyle(el).transform;
        const parts = m.startsWith('matrix(') ? m.slice(7, -1).split(',').map(Number) : null;
        if (parts && parts.length >= 2) {
          const deg = (Math.atan2(parts[1]!, parts[0]!) * 180) / Math.PI;
          const at = Math.floor(((((deg + sector / 2) % 360) + 360) % 360) / sector);
          if (at !== lastTick.current) {
            lastTick.current = at;
            play('tick');
          }
        }
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [spinning, sector]);

  useEffect(() => {
    if (spinId === seen.current || !current) return;
    seen.current = spinId;
    if (prefersReducedMotion()) {
      setRotation(seat * sector);
      play('reveal');
      notify.current(false);
      return;
    }
    setRotation((r) => landingAngle(r, seat, count, spinId));
    setSpinning(true);
    notify.current(true);
  }, [spinId, current, seat, sector, count]);

  const landed = !spinning && !!current;
  const avatar = count <= 6 ? 54 : count <= 10 ? 44 : 34;
  const chosen = players.find((p) => p.id === current);
  return (
    <Card className="flex flex-col items-center gap-3 py-5" data-testid="spinner">
      <div className="relative aspect-square w-full max-w-[330px]" dir="ltr">
        {/* the table */}
        <div
          className="absolute inset-[13%] rounded-full"
          style={{
            background:
              'radial-gradient(circle at 50% 40%, rgb(var(--accent-rgb) / 22%), rgb(var(--accent-rgb) / 6%) 62%, transparent 72%), rgb(var(--surface-2-rgb))',
            boxShadow: 'inset 0 0 0 2px rgb(var(--accent-rgb) / 25%), inset 0 10px 30px rgb(0 0 0 / 0.25)',
          }}
        />
        {/* seats */}
        {players.map((p, i) => {
          const a = ((i * sector - 90) * Math.PI) / 180;
          const on = landed && p.id === current;
          return (
            <div
              key={p.id}
              className="absolute flex w-20 [transform:translate(-50%,-50%)] flex-col items-center gap-0.5"
              style={{ left: `${50 + 41 * Math.cos(a)}%`, top: `${50 + 41 * Math.sin(a)}%` }}
            >
              <span
                className={cn(
                  'rounded-full transition-transform duration-300 ease-[var(--ease-spring)]',
                  on && 'ring-accent ring-offset-surface [transform:scale(1.15)] ring-4 ring-offset-2',
                )}
              >
                <Avatar name={p.name} size={avatar} />
              </span>
              <span
                className={cn(
                  'max-w-full truncate text-[11px] leading-4 font-bold',
                  on ? 'text-accent' : 'text-muted',
                )}
                dir="auto"
              >
                {p.name}
              </span>
            </div>
          );
        })}
        {/* the bottle */}
        <m.div
          ref={bottle}
          // only the bottle's own box turns (a rotating full-size layer would poke out of the screen
          // at its corners and make the page scroll sideways)
          className="absolute inset-x-0 top-[28%] mx-auto flex h-[44%] w-[16%] justify-center will-change-transform"
          initial={false}
          // a full transform string: motion hands it to the browser's own (GPU) animation engine
          animate={{ transform: `rotate(${rotation}deg)` }}
          transition={spinning ? { duration: SPIN_MS / 1000, ease: [0.12, 0.8, 0.18, 1] } : { duration: 0 }}
          onAnimationComplete={() => {
            if (!spinning) return;
            setSpinning(false);
            notify.current(false);
            play('reveal');
          }}
          data-testid="bottle"
        >
          <Bottle />
        </m.div>
      </div>
      <b className="min-h-8 text-2xl" data-testid="chosen" aria-live="polite">
        {spinning ? (
          <span className="text-muted animate-soft-pulse text-base">{t('td.spinning')}</span>
        ) : (
          (chosen?.name ?? '')
        )}
      </b>
    </Card>
  );
}

export function TruthDarePlay({ view, dispatch, me, isHost, now }: PlayProps<TDView, TDAction>) {
  const t = useT();
  const name = view.players.find((p) => p.id === view.current)?.name ?? '';
  const mine = view.local || me === view.current;
  const [custom, setCustom] = useState('');
  // While the bottle turns, nobody's choice or card is shown yet (no spoilers). Worked out during
  // render from the spin id: a state set by the wheel's effect only lands a frame later, so a new card
  // arriving over the network was painted for a moment before the spin hid it.
  const latestSpin = useRef(view.spinId);
  latestSpin.current = view.spinId;
  const [landedSpin, setLandedSpin] = useState(view.spinId);
  const spinning = view.spinId !== landedSpin;
  const setSpinning = (on: boolean) => {
    if (!on) setLandedSpin(latestSpin.current);
  };
  return (
    <div className="flex flex-col gap-3">
      <div className="flex gap-2">
        <Badge>{view.categories.map((c) => t(`td.level.${c}`)).join(' · ')}</Badge>
        <Badge>{t('td.turn', { n: view.turn + 1, total: view.turns })}</Badge>
      </div>
      <BottleWheel view={view} onSpinning={setSpinning} />
      {view.phase === 'spin' &&
        (isHost ? (
          <Button size="xl" disabled={spinning} onClick={() => dispatch({ type: 'spin' })} data-testid="spin">
            {t('td.spin')}
          </Button>
        ) : (
          <p className="text-muted text-center">{t('td.waitSpin')}</p>
        ))}
      {!spinning &&
        view.phase === 'choose' &&
        (mine ? (
          <div className="grid grid-cols-2 gap-2">
            <Button
              size="xl"
              variant="secondary"
              onClick={() => dispatch({ type: 'choose', kind: 'truth' })}
              data-testid="truth"
            >
              <IconMessage size={20} /> {t('td.truth')}
            </Button>
            <Button size="xl" onClick={() => dispatch({ type: 'choose', kind: 'dare' })} data-testid="dare">
              <IconFlame size={20} /> {t('td.dare')}
            </Button>
          </div>
        ) : (
          <p className="text-muted text-center">{t('td.choosing', { name })}</p>
        ))}
      {!spinning && view.phase === 'task' && (
        <>
          <Card className="border-accent/50 py-6 text-center">
            <Badge className="mb-2">
              {view.kind === 'dare' ? <IconFlame size={16} /> : <IconMessage size={16} />}{' '}
              {view.kind === 'dare' ? t('td.dare') : t('td.truth')}
            </Badge>
            <p className="text-xl leading-9 font-black" data-testid="prompt">
              {view.prompt}
            </p>
            {view.author && (
              <p className="text-muted mt-1 text-xs">
                <IconPencil size={14} />{' '}
                {t('td.by', { name: view.players.find((p) => p.id === view.author)?.name ?? '' })}
              </p>
            )}
          </Card>
          {view.endsAt && (
            <Timer
              endsAt={view.endsAt}
              total={view.taskSeconds}
              now={now}
              size={110}
              onTick={(s) => s > 0 && s <= 5 && play('tick')}
            />
          )}
          {(view.local || (me && me !== view.current)) && (
            <form
              className="flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                if (custom.trim().length >= 3) dispatch({ type: 'custom', text: custom.trim() });
                setCustom('');
              }}
            >
              <div className="flex-1">
                <TextField
                  value={custom}
                  onChange={(e) => setCustom(e.target.value)}
                  placeholder={view.kind === 'dare' ? t('td.writeDare') : t('td.writeTruth')}
                  aria-label={t('td.writeOwn')}
                  maxLength={200}
                  data-testid="td-custom"
                />
              </div>
              <Button
                type="submit"
                size="lg"
                className="h-14"
                disabled={custom.trim().length < 3}
                data-testid="td-custom-send"
              >
                <IconPencil size={20} />
              </Button>
            </form>
          )}
          {/* online: others confirm the task was done (no points for yourself); the chosen player or the host may skip */}
          {(view.local || (me && me !== view.current) || isHost || mine) && (
            <div className="grid grid-cols-2 gap-2">
              {(view.local || (me && me !== view.current)) && (
                <Button
                  size="lg"
                  variant="success"
                  onClick={() => (dispatch({ type: 'done', ok: true }), play('correct'))}
                  data-testid="td-done"
                >
                  <IconCheck size={20} /> {t('td.did')}
                </Button>
              )}
              {(isHost || mine) && (
                <Button
                  size="lg"
                  variant="secondary"
                  className={view.local || (me && me !== view.current) ? undefined : 'col-span-2'}
                  onClick={() => dispatch({ type: 'done', ok: false })}
                  data-testid="td-skip"
                >
                  {t('td.skip')}
                </Button>
              )}
            </div>
          )}
        </>
      )}
      <TotalsTable players={view.players} totals={view.points} />
      {isHost && (
        <Button variant="ghost" onClick={() => dispatch({ type: 'end' })}>
          {t('td.end')}
        </Button>
      )}
    </div>
  );
}
