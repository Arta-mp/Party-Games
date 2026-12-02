import { useState } from 'react';
import type { PlayProps, SetupProps } from '@/core/engine/types';
import { PackPicker } from '@/custom/PackPicker';
import { useNum, useT } from '@/i18n';
import { cn } from '@/ui/cn';
import { Badge, Button, Card, Notice, Stepper, TextField, Toggle } from '@/ui/kit';
import type { LiarAction, LiarConfig, LiarView } from './liar';
import { TotalsTable } from './shared-ui';
import { IconCheck, IconX } from '@/ui/icons';

export function LiarSetup({ config, onChange }: SetupProps<LiarConfig>) {
  const t = useT();
  return (
    <div className="flex flex-col gap-3">
      <Stepper
        label={t('ml.cfg.rounds')}
        value={config.rounds}
        min={1}
        max={15}
        onChange={(rounds) => onChange({ ...config, rounds })}
      />
      <Stepper
        label={t('liar.cfg.truthPoints')}
        value={config.truthPoints ?? 2}
        min={0}
        max={10}
        onChange={(truthPoints) => onChange({ ...config, truthPoints })}
      />
      <Stepper
        label={t('liar.cfg.foolPoints')}
        value={config.foolPoints ?? 1}
        min={0}
        max={10}
        onChange={(foolPoints) => onChange({ ...config, foolPoints })}
      />
      <Toggle
        label={t('liar.cfg.funny')}
        hint={t('liar.cfg.funnyHint')}
        checked={config.funnyVote ?? true}
        onChange={(funnyVote) => onChange({ ...config, funnyVote })}
      />
      <PackPicker kind="trivia" value={config.packs} onChange={(packs) => onChange({ ...config, packs })} />
    </div>
  );
}

export function LiarPlay({ view, dispatch, me, isHost }: PlayProps<LiarView, LiarAction>) {
  const t = useT();
  const num = useNum();
  const [text, setText] = useState('');
  const [pick, setPick] = useState<number | null>(null);
  const name = (id: string) => view.players.find((p) => p.id === id)?.name ?? '';
  const q = (
    <Card className="border-accent/40 flex flex-col gap-2 py-5 text-center">
      <Badge className="mx-auto">{t('ml.q', { n: view.round + 1, total: view.total })}</Badge>
      <p className="text-xl leading-9 font-black" data-testid="liar-question">
        {view.question}
      </p>
    </Card>
  );
  if (view.phase === 'write') {
    return (
      <div className="flex flex-col gap-3">
        {q}
        {me && !view.myLie ? (
          <form
            className="flex flex-col gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (text.trim()) dispatch({ type: 'lie', text: text.trim() });
              setText('');
            }}
          >
            <TextField
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={t('liar.placeholder')}
              maxLength={60}
              data-testid="liar-input"
              aria-label={t('liar.placeholder')}
            />
            <Button type="submit" size="lg" disabled={!text.trim()} data-testid="liar-send">
              {t('liar.submit')}
            </Button>
          </form>
        ) : (
          <Notice>{t('hw.waitingOthers', { n: view.written.length, total: view.players.length })}</Notice>
        )}
      </div>
    );
  }
  if (view.phase === 'pick') {
    return (
      <div className="flex flex-col gap-3">
        {q}
        {me && view.myPick == null && view.options ? (
          <>
            <h2 className="font-black">{t('liar.whichTrue')}</h2>
            {view.options.map((o) => (
              <Button
                key={o.index}
                variant={pick === o.index ? 'primary' : 'secondary'}
                size="lg"
                onClick={() => setPick(o.index)}
                data-testid={`liar-opt-${o.text}`}
              >
                {o.text}
              </Button>
            ))}
            <Button
              size="lg"
              disabled={pick == null}
              onClick={() => pick != null && dispatch({ type: 'pick', option: pick })}
              data-testid="liar-pick"
            >
              {t('common.confirm')}
            </Button>
          </>
        ) : (
          <Notice>{t('hw.votesIn', { n: view.picked.length, total: view.players.length })}</Notice>
        )}
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-3">
      {q}
      {view.reveal?.map((o, i) => (
        <Card
          key={i}
          // the answers are turned over one after another
          className={cn('animate-flip-in flex flex-col gap-1 p-3', o.truth && 'border-success bg-success/10')}
          style={{ animationDelay: `${i * 90}ms` }}
          data-testid={o.truth ? 'liar-truth' : undefined}
        >
          <b>
            {o.truth ? (
              <IconCheck size={16} className="text-success inline" />
            ) : (
              <IconX size={16} className="text-muted inline" />
            )}{' '}
            {o.text}
          </b>
          <span className="text-muted text-xs">
            {o.truth ? t('liar.truth') : t('liar.by', { names: o.authors.map(name).join('، ') })}
            {o.pickedBy.length > 0 && ` · ${t('liar.pickedBy', { names: o.pickedBy.map(name).join('، ') })}`}
          </span>
          {view.funnyWinners?.includes(i) && <b className="text-sm">{t('liar.funniest')}</b>}
          {view.phase === 'reveal' &&
            view.funnyVote !== false &&
            !o.truth &&
            !view.funnyWinners &&
            view.myFunny == null &&
            (view.local || (me && !o.authors.includes(me))) && (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => dispatch({ type: 'funny', option: i })}
                data-testid={`liar-funny-${i}`}
              >
                {t('liar.voteFunny')}
              </Button>
            )}
        </Card>
      ))}
      {view.phase === 'reveal' && !view.funnyWinners && view.myFunny != null && (
        <Notice>{t('hw.votesIn', { n: view.funnyVoted.length, total: view.players.length })}</Notice>
      )}
      <TotalsTable players={view.players} totals={view.scores} />
      {Object.keys(view.lastGain).length > 0 && (
        <p className="text-muted text-xs">
          {Object.entries(view.lastGain)
            .map(([p, n]) => `${name(p)} +${num(n)}`)
            .join(' · ')}
        </p>
      )}
      {isHost && view.phase === 'reveal' && (
        <Button size="lg" onClick={() => dispatch({ type: 'next' })} data-testid="liar-next">
          {t('ml.next')}
        </Button>
      )}
    </div>
  );
}
