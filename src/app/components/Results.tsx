import { useEffect } from 'react';
import type { GameResult, Player, PlayerId } from '@/core/engine/types';
import { sessionAwards, type LobbyState } from '@/core/lobby/lobby';
import { useNum, useT, useTm } from '@/i18n';
import { play } from '@/lib/fx';
import { IconSparkles, IconTrophy } from '@/ui/icons';
import { Avatar, Badge, Card, Confetti, SectionTitle } from '@/ui/kit';
import { cn } from '@/ui/cn';

const MEDAL = ['bg-brand text-brand-ink', 'bg-[#c9cbd6] text-black', 'bg-[#d39a6a] text-black'];

export function Scoreboard({ players, scores }: { players: Player[]; scores: Record<PlayerId, number> }) {
  const num = useNum();
  const rows = [...players].sort((a, b) => (scores[b.id] ?? 0) - (scores[a.id] ?? 0));
  const top = Math.max(1, ...rows.map((p) => scores[p.id] ?? 0));
  return (
    <Card className="stagger flex flex-col gap-2.5" data-testid="scoreboard">
      {rows.map((p, i) => {
        const v = scores[p.id] ?? 0;
        return (
          <div key={p.id} className="flex items-center gap-3">
            <span
              className={cn(
                'tabular grid size-7 shrink-0 place-items-center rounded-lg text-xs font-black',
                v > 0 && i < 3 ? MEDAL[i] : 'bg-surface-2 text-muted',
              )}
            >
              {num(i + 1)}
            </span>
            <Avatar name={p.name} size={32} />
            <span className="flex min-w-0 flex-1 flex-col gap-1">
              <span className="truncate leading-5 font-bold">{p.name}</span>
              <span className="bg-surface-2 h-1.5 overflow-hidden rounded-full">
                <span
                  className="bg-accent block h-full rounded-full transition-[width] duration-500"
                  style={{ width: `${Math.max(0, (v / top) * 100)}%` }}
                />
              </span>
            </span>
            <span className="text-accent tabular min-w-8 text-end text-lg font-black">{num(v)}</span>
          </div>
        );
      })}
    </Card>
  );
}

export function Awards({
  session,
  players,
}: {
  session: Pick<LobbyState, 'scores' | 'stats'>;
  players: Player[];
}) {
  const t = useT();
  const num = useNum();
  const awards = sessionAwards({ ...(session as LobbyState), players: players as LobbyState['players'] });
  if (awards.length === 0) return null;
  return (
    <div className="stagger grid grid-cols-2 gap-2" data-testid="awards">
      {awards.map((a) => {
        const p = players.find((x) => x.id === a.playerId);
        return (
          <Card key={a.key} className="flex flex-col items-center gap-1.5 p-3 text-center">
            <span className="text-muted flex items-center gap-1 text-xs font-bold">
              <IconSparkles size={12} className="text-brand" /> {t(a.key)}
            </span>
            {p && <Avatar name={p.name} size={40} />}
            <b className="w-full truncate">{p?.name}</b>
            <Badge className="tabular">{num(a.value)}</Badge>
          </Card>
        );
      })}
    </div>
  );
}

export function ResultsView({
  result,
  players,
  me,
  session,
}: {
  result: GameResult;
  players: Player[];
  me: PlayerId | null;
  session: Pick<LobbyState, 'scores' | 'stats' | 'round'>;
}) {
  const t = useT();
  const tm = useTm();
  const num = useNum();
  const won = me ? result.winners.includes(me) : result.winners.length > 0;
  useEffect(() => {
    play(won ? 'win' : 'lose');
  }, [won]);
  const name = (id: string) => players.find((p) => p.id === id)?.name ?? id;
  const winners = result.winners.slice(0, 6);
  return (
    <div className="flex flex-col gap-4" data-testid="results">
      <Confetti active={won} />
      <Card className="animate-pop relative flex flex-col items-center gap-3 overflow-hidden py-7 text-center">
        <span
          aria-hidden
          className="pointer-events-none absolute inset-x-0 -top-24 h-48 rounded-full opacity-60 blur-3xl"
          style={{ background: 'color-mix(in oklab, var(--accent) 35%, transparent)' }}
        />
        <span
          className={cn(
            'relative grid size-20 place-items-center rounded-3xl',
            won ? 'bg-brand text-brand-ink shadow-glow' : 'bg-surface-2 text-accent',
          )}
        >
          {won ? <IconTrophy size={40} /> : <span className="text-4xl">🎭</span>}
        </span>
        <h2 className="relative text-2xl leading-snug font-black" data-testid="result-title">
          {tm(result.title)}
        </h2>
        {result.lines?.map((l, i) => (
          <p key={i} className="text-muted relative leading-7">
            {tm(l)}
          </p>
        ))}
        {result.secret && (
          <p className="border-hairline bg-surface-2 relative rounded-2xl border px-4 py-2">
            {t('results.secret')} <b className="text-accent">{result.secret}</b>
          </p>
        )}
        {winners.length > 0 && (
          <div className="relative flex -space-x-2 rtl:space-x-reverse" aria-hidden>
            {winners.map((w) => (
              <span key={w} className="ring-surface rounded-full ring-2">
                <Avatar name={name(w)} size={36} />
              </span>
            ))}
          </div>
        )}
        {me && (
          <Badge
            className={cn(
              'relative text-sm',
              won ? 'border-success/40 bg-success/15 text-text' : 'text-text',
            )}
          >
            {won ? t('results.youWon') : t('results.youLost')}
          </Badge>
        )}
      </Card>
      {result.reveal && result.reveal.length > 0 && (
        <>
          <SectionTitle>{t('results.reveal')}</SectionTitle>
          <Card className="stagger flex flex-col gap-2.5">
            {result.reveal.map((r) => (
              <div key={r.playerId + r.label} className="flex items-center gap-2.5">
                <Avatar name={name(r.playerId)} size={30} />
                <span className="min-w-0 flex-1 truncate font-semibold">{name(r.playerId)}</span>
                <span className="text-sm font-bold">{r.label}</span>
                {result.scores[r.playerId] ? (
                  <Badge className="border-accent/30 bg-accent/15 text-text tabular">
                    +{num(result.scores[r.playerId]!)}
                  </Badge>
                ) : null}
              </div>
            ))}
          </Card>
        </>
      )}
      <SectionTitle>{t('results.session', { n: session.round })}</SectionTitle>
      <Scoreboard players={players} scores={session.scores} />
      <Awards session={session} players={players} />
    </div>
  );
}
