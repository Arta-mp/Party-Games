import { Suspense, useEffect, useRef, useState } from 'react';
import type { AnyGameModule, GameMeta, Player, PlayMode } from '@/core/engine/types';
import { FAMILIES, gamesOf, loadGame, playable } from '@/games/registry';
import { useNum, useT, useTm } from '@/i18n';
import { cn } from '@/ui/cn';
import { IconChevronDown, IconForward, IconHelp, IconUsers } from '@/ui/icons';
import { Badge, Button, Notice, Sheet } from '@/ui/kit';
import { HowTo } from './HowTo';

export function GameCard({
  meta,
  disabled,
  onClick,
  selected,
  testId,
}: {
  meta: GameMeta;
  disabled?: boolean;
  onClick?: () => void;
  selected?: boolean;
  testId?: string;
}) {
  const t = useT();
  const num = useNum();
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      data-family={meta.family}
      data-testid={testId ?? `game-${meta.id}`}
      aria-pressed={selected}
      className={cn(
        'surface pressable group hover:bg-surface-2 flex min-h-20 w-full items-center gap-3 rounded-2xl p-3 text-start disabled:opacity-40',
        selected && 'border-accent bg-accent/10 ring-accent/60 ring-2',
      )}
    >
      <span
        className="grid size-13 shrink-0 place-items-center rounded-2xl text-[1.6rem] shadow-[inset_0_1px_0_rgb(255_255_255/.12)]"
        style={{
          background:
            'linear-gradient(145deg, color-mix(in oklab, var(--accent) 34%, transparent), color-mix(in oklab, var(--accent) 10%, transparent))',
        }}
        aria-hidden
      >
        {meta.emoji}
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="leading-6 font-black">{t(`game.${meta.id}.name`)}</span>
        <span className="text-muted line-clamp-2 text-xs leading-5">{t(`game.${meta.id}.desc`)}</span>
      </span>
      <span className="flex shrink-0 flex-col items-end gap-1.5">
        <Badge className="tabular">
          <IconUsers size={12} />
          {meta.maxPlayers >= 30
            ? `${num(meta.minPlayers)}+`
            : `${num(meta.minPlayers)}–${num(meta.maxPlayers)}`}
        </Badge>
        <IconForward size={16} className="text-muted transition-transform group-hover:translate-x-0.5" />
      </span>
    </button>
  );
}

/** Family → mode browser. Modes that don't fit the current player count are disabled. */
export function GamePicker({
  playerCount,
  mode,
  onPick,
  selected,
}: {
  playerCount: number;
  mode: PlayMode;
  onPick: (id: string) => void;
  selected?: string | null;
}) {
  const t = useT();
  const num = useNum();
  const [open, setOpen] = useState<string | null>(null);
  return (
    <div className="flex flex-col gap-2.5">
      <p className="text-muted flex items-center gap-1.5 text-xs">
        <IconUsers size={14} /> {t('picker.forPlayers', { n: num(playerCount) })}
      </p>
      {FAMILIES.map((f) => {
        const games = gamesOf(f.id);
        const isOpen = open === f.id || (open == null && games.some((g) => g.id === selected));
        const fits = games.filter((g) => playable(g, playerCount, mode)).length;
        return (
          <div
            key={f.id}
            data-family={f.id}
            className={cn(
              'border-hairline rounded-3xl border p-1.5 transition-colors duration-200',
              isOpen ? 'bg-accent/6 border-accent/30' : 'bg-surface-2/60',
            )}
          >
            <button
              type="button"
              className="pressable flex min-h-14 w-full items-center gap-3 rounded-2xl px-2 text-start"
              onClick={() => setOpen(isOpen ? '' : f.id)}
              aria-expanded={isOpen}
              data-testid={`family-${f.id}`}
            >
              <span className="bg-accent/15 grid size-10 place-items-center rounded-xl text-xl" aria-hidden>
                {f.emoji}
              </span>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="text-accent text-base leading-6 font-black">{t(`family.${f.id}`)}</span>
                <span className="text-muted text-xs">
                  {t('picker.fits', { n: num(fits), total: num(games.length) })}
                </span>
              </span>
              <IconChevronDown
                size={20}
                className={cn('text-muted transition-transform duration-200', isOpen && 'rotate-180')}
              />
            </button>
            {isOpen && (
              <div className="stagger flex flex-col gap-2 p-1 pt-1.5">
                {games.map((g) => (
                  <GameCard
                    key={g.id}
                    meta={g}
                    selected={selected === g.id}
                    disabled={!playable(g, playerCount, mode)}
                    onClick={() => onPick(g.id)}
                  />
                ))}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

/** Loads a mode and shows its Setup screen + how-to; confirms a validated config. */
export function GameConfigSheet({
  gameId,
  initial,
  playerCount,
  players,
  mode,
  onClose,
  onConfirm,
}: {
  gameId: string | null;
  initial?: unknown;
  playerCount: number;
  players?: Player[];
  mode: PlayMode;
  onClose: () => void;
  onConfirm: (gameId: string, config: unknown) => void;
}) {
  const t = useT();
  const tm = useTm();
  const [mod, setMod] = useState<AnyGameModule | null>(null);
  const [config, setConfig] = useState<unknown>(null);
  const [how, setHow] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  // `initial` is read only when the sheet opens: online it is a fresh object on every lobby update
  // (someone joins or gets ready), which must not throw away the settings being edited
  const initialRef = useRef(initial);
  initialRef.current = initial;
  useEffect(() => {
    if (!gameId) return;
    let alive = true;
    setMod(null);
    setLoadFailed(false);
    loadGame(gameId).then(
      (m) => {
        if (!alive) return;
        setMod(m);
        const parsed = m.configSchema.safeParse(initialRef.current);
        setConfig(parsed.success ? parsed.data : m.defaultConfig);
      },
      () => alive && setLoadFailed(true),
    );
    return () => {
      alive = false;
    };
  }, [gameId, attempt]);
  const invalid = mod?.validate?.(config as never, playerCount) ?? null;
  const Setup = mod?.screens.Setup;
  return (
    <Sheet
      open={!!gameId}
      onClose={onClose}
      title={
        gameId ? (
          <span className="flex items-center gap-2">
            <span aria-hidden>{mod?.meta.emoji}</span>
            {t(`game.${gameId}.name`)}
          </span>
        ) : (
          ''
        )
      }
      footer={
        gameId ? (
          <div data-family={mod?.family} className="flex flex-col gap-2">
            {invalid && <Notice tone="warn">{tm(invalid)}</Notice>}
            <Button
              size="lg"
              block
              disabled={!mod}
              onClick={() => mod && onConfirm(gameId, config)}
              data-testid="confirm-game"
            >
              {t('lobby.chooseThis')}
            </Button>
          </div>
        ) : undefined
      }
    >
      {gameId && (
        <div data-family={mod?.family} className="flex flex-col gap-3">
          <div className="flex items-start gap-3">
            <p className="text-muted flex-1 text-sm leading-7">{t(`game.${gameId}.desc`)}</p>
            <Button variant="secondary" size="sm" onClick={() => setHow(true)} className="shrink-0">
              <IconHelp size={18} /> {t('how.short')}
            </Button>
          </div>
          {!mod && !loadFailed && <Notice>{t('common.loading')}</Notice>}
          {loadFailed && (
            <div className="flex flex-col gap-2">
              <Notice tone="danger">{t('err.load-failed')}</Notice>
              <Button variant="secondary" onClick={() => setAttempt((n) => n + 1)}>
                {t('common.retry')}
              </Button>
            </div>
          )}
          {mod && Setup && (
            <Suspense fallback={null}>
              <Setup
                config={config as never}
                onChange={setConfig}
                playerCount={playerCount}
                players={players}
                mode={mode}
              />
            </Suspense>
          )}
          <HowTo gameId={gameId} open={how} onClose={() => setHow(false)} />
        </div>
      )}
    </Sheet>
  );
}
