import { useNum, useT } from '@/i18n';
import { IconUsers } from '@/ui/icons';
import { Badge, Sheet } from '@/ui/kit';
import { META, type GameId } from '@/games/meta';

export function HowTo({ gameId, open, onClose }: { gameId: string; open: boolean; onClose: () => void }) {
  const t = useT();
  const num = useNum();
  const meta = META[gameId as GameId];
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={
        <span className="flex items-center gap-2">
          <span aria-hidden>{meta?.emoji}</span>
          {t(`game.${gameId}.name`)}
        </span>
      }
    >
      <div data-family={meta?.family} className="flex flex-col gap-3">
        <div className="flex items-center gap-2">
          <span className="text-muted text-sm font-bold">{t('how.title')}</span>
          {meta && (
            <Badge className="ms-auto">
              <IconUsers size={12} />
              {t('how.players', { min: num(meta.minPlayers), max: num(meta.maxPlayers) })}
            </Badge>
          )}
        </div>
        <ol className="stagger relative flex flex-col gap-3" data-testid="howto">
          {[1, 2, 3].map((i) => (
            <li key={i} className="surface flex gap-3 rounded-2xl p-3.5">
              <span className="bg-accent text-accent-ink grid size-9 shrink-0 place-items-center rounded-xl text-lg font-black">
                {num(i)}
              </span>
              <p className="leading-7">{t(`game.${gameId}.how${i}`)}</p>
            </li>
          ))}
        </ol>
      </div>
    </Sheet>
  );
}
