import { useState } from 'react';
import type { PlayProps, SetupProps } from '@/core/engine/types';
import { PackPicker } from '@/custom/PackPicker';
import { useNum, useT } from '@/i18n';
import { play } from '@/lib/fx';
import { cn } from '@/ui/cn';
import { Badge, Button, Card, Notice, Stepper, TextField, Timer } from '@/ui/kit';
import { WordGrid } from './board-ui';
import type { CWAction, CWConfig, CWView } from './codewords';
import { IconCrown, IconDice } from '@/ui/icons';

/** a small team-coloured square (replaces the red/blue square emoji) */
function TeamSquare({ team }: { team: 'red' | 'blue' }) {
  return (
    <span
      aria-hidden
      className={cn('inline-block size-3 shrink-0 rounded-[3px]', team === 'red' ? 'bg-team-a' : 'bg-team-b')}
    />
  );
}

export function CodewordsSetup({ config, onChange, players }: SetupProps<CWConfig>) {
  const t = useT();
  const num = useNum();
  const setTeam = (id: string, team: number) => {
    const manualTeams = { ...config.manualTeams };
    if (team < 0) delete manualTeams[id];
    else manualTeams[id] = team;
    // a captain moved to the other team is no longer that team's captain
    const captains = { ...config.captains };
    if (captains.red === id && team !== 0) delete captains.red;
    if (captains.blue === id && team !== 1) delete captains.blue;
    onChange({ ...config, manualTeams, captains });
  };
  const toggleCaptain = (id: string, team: 'red' | 'blue') =>
    onChange({
      ...config,
      captains: { ...config.captains, [team]: config.captains[team] === id ? undefined : id },
    });
  return (
    <div className="flex flex-col gap-3">
      {players && players.length > 0 && (
        <div className="flex flex-col gap-2" data-testid="cw-teams">
          <span className="text-muted text-sm font-bold">{t('cw.cfg.teams')}</span>
          {players.map((p) => {
            const team = config.manualTeams[p.id] ?? -1;
            const color = team === 0 ? 'red' : team === 1 ? 'blue' : null;
            return (
              <div key={p.id} className="flex items-center gap-2">
                <span className="min-w-0 flex-1 truncate font-bold">{p.name}</span>
                <div className="bg-surface-2 flex gap-1 rounded-xl p-1" role="radiogroup" aria-label={p.name}>
                  {[-1, 0, 1].map((ti) => (
                    <button
                      key={ti}
                      type="button"
                      role="radio"
                      aria-checked={team === ti}
                      data-testid={`cw-team-${p.name}-${ti}`}
                      onClick={() => setTeam(p.id, ti)}
                      className={cn(
                        'h-10 min-w-10 rounded-lg px-2 text-sm',
                        team === ti &&
                          (ti === 0
                            ? 'bg-team-a text-white'
                            : ti === 1
                              ? 'bg-team-b text-white'
                              : 'bg-border'),
                      )}
                    >
                      {ti < 0 ? <IconDice size={18} /> : <TeamSquare team={ti === 0 ? 'red' : 'blue'} />}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  disabled={!color}
                  aria-pressed={!!color && config.captains[color] === p.id}
                  aria-label={t('cw.captain')}
                  data-testid={`cw-captain-${p.name}`}
                  onClick={() => color && toggleCaptain(p.id, color)}
                  className={cn(
                    'size-10 rounded-lg text-lg disabled:opacity-25',
                    color && config.captains[color] === p.id
                      ? 'bg-accent/30 ring-accent ring-2'
                      : 'bg-surface-2',
                  )}
                >
                  <IconCrown size={18} />
                </button>
              </div>
            );
          })}
          <span className="text-muted text-xs">{t('cw.cfg.teamsHint')}</span>
        </div>
      )}
      <Stepper
        label={t('cw.cfg.turn')}
        value={config.turnSeconds}
        min={0}
        max={600}
        step={30}
        format={(v) => (v ? t('common.seconds', { n: num(v) }) : t('common.noTimer'))}
        onChange={(turnSeconds) => onChange({ ...config, turnSeconds })}
      />
      <Stepper
        label={t('cw.cfg.clueTime')}
        hint={t('cw.cfg.clueTimeHint')}
        value={config.clueSeconds ?? 0}
        min={0}
        max={600}
        step={15}
        format={(v) => (v ? t('common.seconds', { n: num(v) }) : t('common.noTimer'))}
        onChange={(clueSeconds) => onChange({ ...config, clueSeconds })}
      />
      <Stepper
        label={t('cw.cfg.assassins')}
        hint={t('cw.cfg.assassinsHint')}
        value={config.assassins ?? 1}
        min={1}
        max={3}
        onChange={(assassins) => onChange({ ...config, assassins })}
      />
      <PackPicker kind="words" value={config.packs} onChange={(packs) => onChange({ ...config, packs })} />
    </div>
  );
}

export function CodewordsPlay({ view, dispatch, me, now }: PlayProps<CWView, CWAction>) {
  const t = useT();
  const num = useNum();
  const [word, setWord] = useState('');
  const [count, setCount] = useState(1);
  const name = (id: string) => view.players.find((p) => p.id === id)?.name ?? '';
  const myTurn = view.myTeam === view.turn;
  const captainNow = view.captains[view.turn];
  const canGuess = view.phase === 'guess' && (view.local ? !view.amCaptain : myTurn && !view.amCaptain);
  const teamLabel = (c: 'red' | 'blue') => t(c === 'red' ? 'cw.red' : 'cw.blue');

  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-2 gap-2">
        {(['red', 'blue'] as const).map((c) => (
          <Card
            key={c}
            className={cn('p-3', view.turn === c && view.phase !== 'over' && 'ring-accent ring-2')}
          >
            <div className="flex items-center justify-between">
              <b className="inline-flex items-center gap-2">
                <TeamSquare team={c} />
                {teamLabel(c)}
              </b>
              <Badge data-testid={`left-${c}`}>{t('cw.left', { n: num(view.left[c]) })}</Badge>
            </div>
            <p className="text-muted mt-1 text-xs">
              <IconCrown size={14} className="inline" /> {name(view.captains[c])} ·{' '}
              {view.teams[c]
                .filter((p) => p !== view.captains[c])
                .map(name)
                .join('، ')}
            </p>
          </Card>
        ))}
      </div>
      {view.myTeam && (
        <p className="text-center text-sm">
          {t('cw.youAre', {
            team: teamLabel(view.myTeam),
            role: view.amCaptain ? t('cw.captain') : t('cw.operative'),
          })}
        </p>
      )}
      {view.clue && view.phase === 'guess' && (
        <Card className="flex items-center justify-center gap-3 py-3 text-xl font-black" data-testid="clue">
          <span>«{view.clue.word}»</span>
          <Badge className="text-lg">{view.clue.count === 0 ? '∞' : num(view.clue.count)}</Badge>
          {view.endsAt && <Timer endsAt={view.endsAt} total={view.timerTotal} now={now} size={56} />}
        </Card>
      )}
      {view.phase === 'clue' && view.endsAt && (
        <Timer endsAt={view.endsAt} total={view.timerTotal} now={now} size={88} />
      )}
      <WordGrid
        words={view.words}
        revealed={view.revealed}
        colors={view.colors}
        disabled={!canGuess}
        onPick={canGuess ? (i) => (dispatch({ type: 'reveal', index: i }), play('tap')) : undefined}
      />
      {view.phase === 'clue' &&
        (view.amCaptain && me === captainNow ? (
          <form
            className="flex flex-col gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (!word.trim()) return;
              dispatch({ type: 'clue', word: word.trim(), count });
              setWord('');
            }}
          >
            <TextField
              value={word}
              onChange={(e) => setWord(e.target.value.replace(/\s+/g, ''))}
              placeholder={t('cw.cluePlaceholder')}
              data-testid="cw-clue"
              aria-label={t('cw.cluePlaceholder')}
            />
            <Stepper
              label={t('cw.count')}
              value={count}
              min={0}
              max={9}
              format={(v) => (v === 0 ? '∞' : num(v))}
              onChange={setCount}
            />
            <Button type="submit" size="lg" disabled={!word.trim()} data-testid="cw-send">
              {t('cw.giveClue')}
            </Button>
          </form>
        ) : (
          <Notice>{t('cw.waitClue', { name: name(captainNow) })}</Notice>
        ))}
      {canGuess && (
        <Button variant="secondary" onClick={() => dispatch({ type: 'endTurn' })} data-testid="cw-end">
          {t('cw.endTurn', { n: num(view.guessesLeft > 20 ? 0 : view.guessesLeft) })}
        </Button>
      )}
      {view.phase === 'guess' && !canGuess && (
        <Notice>{t('cw.teamGuessing', { team: teamLabel(view.turn) })}</Notice>
      )}
      {view.history.length > 0 && (
        <p className="text-muted text-xs">
          {view.history.map((h, i) => (
            <span key={i} className="me-3 inline-flex items-center gap-1">
              <TeamSquare team={h.team} /> {h.word} {h.count}
            </span>
          ))}
        </p>
      )}
    </div>
  );
}
