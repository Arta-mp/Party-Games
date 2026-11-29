import { useEffect, useMemo, useRef, useState } from 'react';
import type { AnyGameModule, Player, PlayerId } from '@/core/engine/types';
import { useErr, useT } from '@/i18n';
import { play } from '@/lib/fx';
import { useEnterOnChange, useWakeLock } from '@/lib/hooks';

/** what counts as "the game moved on" for the phase transition: its phase, round or turn */
function phaseKey(view: unknown): string {
  if (!view || typeof view !== 'object') return '';
  const v = view as Record<string, unknown>;
  return [v.phase, v.round, v.turn, v.index, v.hand, v.night].map((x) => String(x ?? '')).join('|');
}
import { IconEye } from '@/ui/icons';
import { Button, Handoff, Notice, PlayerPicker, Sheet } from '@/ui/kit';
import { useLocal } from '../local';

/**
 * Pass & Play stage. Whoever is in `pending()` gets the phone privately (hand-off screen first);
 * otherwise the shared public view is shown and the table can drive host actions.
 */
export function LocalStage() {
  const t = useT();
  const errText = useErr();
  const { runner, module, act, tick } = useLocal();
  useLocal((s) => s.rev); // re-render on every change
  const [confirmed, setConfirmed] = useState<PlayerId | null>(null);
  const [peek, setPeek] = useState<PlayerId | null>(null);
  const [peekPick, setPeekPick] = useState<PlayerId | null>(null);
  const [peekOpen, setPeekOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useWakeLock(true);
  const stage = useRef<HTMLDivElement>(null);
  useEnterOnChange(stage, runner ? phaseKey(runner.viewFor('public')) : '');

  useEffect(() => {
    const id = setInterval(() => tick(Date.now()), 250);
    return () => clearInterval(id);
  }, [tick]);

  const pending = runner?.pending() ?? [];
  const privateFor = peek ?? pending[0] ?? null;
  // whenever the shared screen is shown, the next private view needs a fresh hand-off
  useEffect(() => {
    if (!privateFor) setConfirmed(null);
  }, [privateFor]);

  if (!runner || !module) return null;
  const players = runner.players;
  const name = (id: PlayerId) => players.find((p) => p.id === id)?.name ?? '';
  const Play = module.screens.Play;

  const dispatch = (actor: PlayerId) => (a: unknown) => {
    const err = act(actor, a);
    setError(err);
    if (err) play('wrong');
  };

  if (privateFor && confirmed !== privateFor) {
    return (
      <Handoff
        name={name(privateFor)}
        reason={peek ? t('pp.peekReason') : undefined}
        onReady={() => {
          play('reveal');
          setConfirmed(privateFor);
        }}
      />
    );
  }

  if (privateFor) {
    return (
      <div className="animate-page flex flex-col gap-3" data-testid="private-view">
        <div className="border-accent/30 bg-accent/10 flex items-center gap-2 rounded-2xl border px-3 py-2 text-sm font-bold">
          <IconEye size={18} className="text-accent" />
          {t('pp.onlyYou', { name: name(privateFor) })}
        </div>
        <Play
          key={privateFor}
          view={runner.viewFor(privateFor) as never}
          dispatch={dispatch(privateFor)}
          me={privateFor}
          isHost={false}
          players={players}
          mode="local"
          now={Date.now}
        />
        {error && <Notice tone="danger">{errText(error)}</Notice>}
        {peek && (
          <Button
            variant="secondary"
            onClick={() => {
              setPeek(null);
              setConfirmed(null);
            }}
            data-testid="peek-done"
          >
            {t('pp.hideAndReturn')}
          </Button>
        )}
      </div>
    );
  }

  return (
    <div ref={stage} className="flex flex-col gap-3" data-testid="public-view">
      <Play
        key="public"
        view={runner.viewFor('public') as never}
        dispatch={dispatch(runner.hostId)}
        me={null}
        isHost
        players={players}
        mode="local"
        now={Date.now}
      />
      {error && <Notice tone="danger">{errText(error)}</Notice>}
      <Button variant="ghost" onClick={() => setPeekOpen(true)} data-testid="peek">
        <IconEye size={18} /> {t('pp.peek')}
      </Button>
      <Sheet
        open={peekOpen}
        onClose={() => setPeekOpen(false)}
        title={t('pp.peekTitle')}
        footer={
          <Button
            size="lg"
            block
            disabled={!peekPick}
            onClick={() => {
              setPeek(peekPick);
              setConfirmed(null);
              setPeekOpen(false);
              setPeekPick(null);
            }}
          >
            {t('common.confirm')}
          </Button>
        }
      >
        <PlayerPicker players={players} value={peekPick} onChange={setPeekPick} />
      </Sheet>
    </div>
  );
}

/** Online stage: render my own view as received from the host. */
export function OnlineStage({
  module,
  view,
  me,
  isHost,
  players,
  dispatch,
  now,
  lastError,
  errorParams,
  errorAt,
}: {
  module: AnyGameModule;
  view: unknown;
  me: PlayerId;
  isHost: boolean;
  players: Player[];
  dispatch: (a: unknown) => void;
  now: () => number;
  lastError: string | null;
  errorParams?: Record<string, string | number> | null;
  /** when the error arrived: a repeated error code is a new event */
  errorAt: number | null;
}) {
  const t = useT();
  const errText = useErr();
  useWakeLock(true);
  const Play = module.screens.Play;
  // a rejected action: buzz and say why (for a few seconds), like pass & play does
  const [shown, setShown] = useState<string | null>(null);
  const lastAt = useRef(errorAt);
  useEffect(() => {
    if (!lastError || errorAt === lastAt.current) return;
    lastAt.current = errorAt;
    play('wrong');
    setShown(lastError);
    const id = setTimeout(() => setShown(null), 4000);
    return () => clearTimeout(id);
  }, [lastError, errorAt]);
  const stableNow = useMemo(() => now, [now]);
  const stage = useRef<HTMLDivElement>(null);
  useEnterOnChange(stage, phaseKey(view));
  if (!view) return <Notice>{t('common.loading')}</Notice>;
  return (
    <div ref={stage} className="flex flex-col gap-3">
      {shown && (
        <div className="animate-pop" data-testid="game-error">
          <Notice tone="danger">{errText(shown, errorParams)}</Notice>
        </div>
      )}
      <Play
        view={view as never}
        dispatch={dispatch}
        me={me}
        isHost={isHost}
        players={players}
        mode="online"
        now={stableNow}
      />
    </div>
  );
}
