import { useEffect } from 'react';
import type { GameResult, Player, PlayerId } from '@/core/engine/types';
import { sessionAwards, type LobbyState } from '@/core/lobby/lobby';
import { useNum, useT, useTm } from '@/i18n';
import { play } from '@/lib/fx';
import { IconTrophy, IconUsers } from '@/ui/icons';
import { AnimatedNumber, Avatar, Badge, Bar, Card, Confetti, SectionTitle } from '@/ui/kit';
import { cn } from '@/ui/cn';

/** gold, silver, bronze */
const MEDAL = ['bg-[#ffd60a] text-black', 'bg-[#c7c7cc] text-black', 'bg-[#d0965c] text-black'];

export function Scoreboard({ players, scores }: { players: Player[]; scores: Record<PlayerId, number> }) {
  const num = useNum();
  const rows = [...players].sort((a, b) => (scores[b.id] ?? 0) - (scores[a.id] ?? 0));
  const top = Math.max(1, ...rows.map((p) => scores[p.id] ?? 0));
  return (
    <Card className="stagger flex flex-col gap-3" data-testid="scoreboard">
      {rows.map((p, i) => {
        const v = scores[p.id] ?? 0;
        return (
          <div key={p.id} className="flex items-center gap-3">
            <span
              className={cn(
                'tabular grid size-7 shrink-0 place-items-center rounded-full text-[13px] font-semibold',
                v > 0 && i < 3 ? MEDAL[i] : 'bg-fill text-muted',
              )}
            >
              {num(i + 1)}
            </span>
            <Avatar name={p.name} size={32} />
            <span className="flex min-w-0 flex-1 flex-col gap-1">
              <span className="truncate text-[17px] leading-5">{p.name}</span>
              <span className="bg-fill h-1.5 overflow-hidden rounded-full">
                <Bar fraction={v / top} delay={0.1 + i * 0.05} className="bg-brand" />
              </span>
            </span>
            <span className="text-brand min-w-8 text-end text-[20px] font-semibold">
              <AnimatedNumber value={v} />
            </span>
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
    <div className="ios-group flex flex-col" data-testid="awards">
      {awards.map((a) => {
        const p = players.find((x) => x.id === a.playerId);
        return (
          <div key={a.key} className="flex min-h-14 items-center gap-3 px-4 py-2 [--sep-inset:58px]">
            <span className="grid size-[30px] shrink-0 place-items-center rounded-[8px] bg-[#ffd60a] text-black">
              <IconTrophy size={18} weight="fill" />
            </span>
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="text-muted text-[13px] leading-5">{t(a.key)}</span>
              <span className="truncate text-[17px]">{p?.name}</span>
            </span>
            {p && <Avatar name={p.name} size={32} />}
            <Badge className="tabular">{num(a.value)}</Badge>
          </div>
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
  // the round ended wherever the game screen was scrolled to: show the result from its title
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, []);
  const name = (id: string) => players.find((p) => p.id === id)?.name ?? id;
  const winners = result.winners.slice(0, 6);
  return (
    <div className="flex flex-col gap-4" data-testid="results">
      <Confetti active={won} />
      <Card className="animate-pop relative flex flex-col items-center gap-3 overflow-hidden py-7 text-center">
        <span
          className={cn(
            'relative grid size-20 place-items-center rounded-full',
            won ? 'bg-[#ffd60a] text-black' : 'bg-fill text-muted',
          )}
        >
          {won ? <IconTrophy size={36} /> : <IconUsers size={36} />}
        </span>
        <h2 className="font-display relative text-3xl" data-testid="result-title">
          {tm(result.title)}
        </h2>
        {result.lines?.map((l, i) => (
          <p key={i} className="text-muted relative leading-7">
            {tm(l)}
          </p>
        ))}
        {result.secret && (
          <p className="bg-fill relative rounded-[var(--radius-card)] px-4 py-2">
            {t('results.secret')} <b className="text-brand">{result.secret}</b>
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
          <Badge className={cn('relative text-sm', won ? 'bg-success/20 text-text' : 'text-text')}>
            {won ? t('results.youWon') : t('results.youLost')}
          </Badge>
        )}
      </Card>
      {result.reveal && result.reveal.length > 0 && (
        <>
          <SectionTitle>{t('results.reveal')}</SectionTitle>
          <Card className="stagger flex flex-col gap-2.5">
            {result.reveal.map((r) => (
              <div key={r.playerId} className="flex items-center gap-2.5">
                <Avatar name={name(r.playerId)} size={30} />
                <span className="min-w-0 flex-1 truncate font-semibold">{name(r.playerId)}</span>
                <span className="text-sm font-bold">
                  {(typeof r.label === 'string' ? r.label : tm(r.label)).replace(/\d+/g, (d) =>
                    num(Number(d)),
                  )}
                </span>
                {result.scores[r.playerId] ? (
                  <Badge className="bg-brand/20 text-text tabular">+{num(result.scores[r.playerId]!)}</Badge>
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
