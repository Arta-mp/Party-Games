import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { cleanName, validateName } from '@/core/identity/identity';
import { useIdentity } from '@/core/identity/store';
import type { Msg } from '@/core/engine/types';
import { META, type GameId } from '@/games/meta';
import { useNum, useT, useTm } from '@/i18n';
import {
  IconClose,
  IconCrown,
  IconGamepad,
  IconHelp,
  IconPhone,
  IconPlay,
  IconPlus,
  IconRepeat,
  IconSliders,
  IconStop,
} from '@/ui/icons';
import {
  Badge,
  Button,
  Card,
  IconButton,
  ListItem,
  Notice,
  PlayerChip,
  Screen,
  SectionTitle,
  Sheet,
  TextField,
} from '@/ui/kit';
import { useLocal } from '../local';
import { GameCard, GameConfigSheet, GamePicker } from '../components/GamePicker';
import { HowTo } from '../components/HowTo';
import { ResultsView, Scoreboard } from '../components/Results';
import { LocalStage } from '../components/Stage';
import { AnimatePresence } from 'motion/react';

/** Pass & Play setup: the host types everyone's name, picks a game, starts. No internet needed. */
export function LocalSetup() {
  const t = useT();
  const num = useNum();
  const nav = useNavigate();
  const me = useIdentity((s) => s.name)!;
  const local = useLocal();
  const [draft, setDraft] = useState('');
  const [picker, setPicker] = useState(false);
  const [configFor, setConfigFor] = useState<string | null>(null);
  /** why the game couldn't start, and for which setup (it's stale once players or the game change) */
  const [failed, setFailed] = useState<{ msg: Msg; setup: string } | null>(null);
  const [starting, setStarting] = useState(false);
  const tm = useTm();
  const [how, setHow] = useState(false);

  useEffect(() => {
    void local.restore();
  }, [local]);
  useEffect(() => {
    if (local.restored && local.names.length === 0) local.setNames([me]);
  }, [local, local.restored, me]);
  useEffect(() => {
    if (local.restored && local.runner) nav('/local/play', { replace: true });
    // only on first restore
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [local.restored]);

  const names = local.names;
  const setupKey = `${names.join('|')}#${local.gameId ?? ''}#${JSON.stringify(local.config ?? null)}`;
  const error = failed?.setup === setupKey ? failed.msg : null;
  const nameErr = draft ? validateName(draft) : null;
  const dup = names.includes(cleanName(draft));
  const add = () => {
    if (validateName(draft) !== 'ok' || dup) return;
    local.setNames([...names, cleanName(draft)]);
    setDraft('');
  };
  const meta = local.gameId ? META[local.gameId as GameId] : null;

  return (
    <Screen
      title={
        <span className="flex items-center gap-2">
          <IconPhone size={20} className="text-muted" /> {t('home.local')}
        </span>
      }
      onBack={() => nav('/')}
      footer={
        <div className="flex flex-col gap-2">
          {error && (
            <div role="alert" className="animate-pop" data-testid="local-error">
              <Notice tone="danger">{tm(error)}</Notice>
            </div>
          )}
          <Button
            size="xl"
            block
            disabled={!local.gameId}
            loading={starting}
            data-testid="local-start"
            onClick={async () => {
              setStarting(true);
              // never leave the button spinning, whatever happens while starting
              const err = await local.start().catch(() => ({ k: 'err.internal' }) as const);
              setStarting(false);
              setFailed(err ? { msg: err, setup: setupKey } : null);
              if (!err) nav('/local/play');
            }}
          >
            {local.gameId ? (
              <>
                <IconPlay size={22} /> {t('lobby.start')}
              </>
            ) : (
              t('lobby.pickFirst')
            )}
          </Button>
        </div>
      }
    >
      <SectionTitle>{t('local.players', { n: num(names.length) })}</SectionTitle>
      <form
        className="flex items-start gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          add();
        }}
      >
        <div className="min-w-0 flex-1">
          <TextField
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={t('local.addPlaceholder')}
            maxLength={20}
            data-testid="local-name"
            aria-label={t('local.addPlaceholder')}
            hint={dup ? t('local.dup') : nameErr && nameErr !== 'ok' ? t(`name.err.${nameErr}`) : undefined}
          />
        </div>
        <Button
          type="submit"
          variant="secondary"
          size="icon"
          className="size-14"
          disabled={nameErr !== 'ok' || dup}
          aria-label={t('local.add')}
          data-testid="local-add"
        >
          <IconPlus size={24} />
        </Button>
      </form>
      <div className="ios-group flex flex-col">
        <AnimatePresence initial={false}>
          {names.map((n, i) => (
            <ListItem key={n} className="[--sep-inset:64px]">
              <PlayerChip
                name={n}
                badges={
                  i === 0 ? (
                    <Badge className="text-brand">
                      <IconCrown size={12} /> {t('lobby.host')}
                    </Badge>
                  ) : undefined
                }
                trailing={
                  i > 0 ? (
                    <IconButton
                      label={t('common.remove')}
                      icon={IconClose}
                      onClick={() => local.setNames(names.filter((x) => x !== n))}
                    />
                  ) : undefined
                }
              />
            </ListItem>
          ))}
        </AnimatePresence>
      </div>
      {/* iOS group footer: the one line of guidance, under what it's about (not a card above it) */}
      <p className="text-muted -mt-2 ps-4 text-[13px] leading-5">{t('local.intro')}</p>

      <SectionTitle>{t('lobby.game')}</SectionTitle>
      {meta ? (
        <div className="flex flex-col gap-2" data-family={meta.family}>
          <div data-testid="selected-game" className="sr-only">
            {t(`game.${meta.id}.name`)}
          </div>
          <GameCard meta={meta} selected testId="selected-game-card" onClick={() => setConfigFor(meta.id)} />
          <div className="grid grid-cols-2 gap-2">
            <Button variant="secondary" onClick={() => setHow(true)}>
              <IconHelp size={18} /> {t('how.short')}
            </Button>
            <Button variant="secondary" onClick={() => setConfigFor(meta.id)}>
              <IconSliders size={18} /> {t('lobby.configure')}
            </Button>
          </div>
        </div>
      ) : (
        <Card className="text-muted flex flex-col items-center gap-2 py-6 text-center">
          <IconGamepad size={32} weight="fill" className="text-muted" />
          {t('lobby.pickHint')}
        </Card>
      )}
      <Button variant="secondary" onClick={() => setPicker(true)} data-testid="pick-game">
        <IconGamepad size={20} /> {meta ? t('lobby.changeGame') : t('lobby.pickGame')}
      </Button>
      {local.session.round > 0 && (
        <>
          <SectionTitle>{t('results.session', { n: local.session.round })}</SectionTitle>
          <Scoreboard players={local.session.players} scores={local.session.scores} />
        </>
      )}

      <Sheet open={picker} onClose={() => setPicker(false)} title={t('lobby.pickGame')}>
        <GamePicker
          playerCount={names.length}
          mode="local"
          selected={local.gameId}
          onPick={(id) => {
            setPicker(false);
            setConfigFor(id);
          }}
        />
      </Sheet>
      <GameConfigSheet
        gameId={configFor}
        initial={local.gameId === configFor ? local.config : undefined}
        playerCount={names.length}
        players={names.map((name, i) => ({ id: `p${i + 1}`, name }))}
        mode="local"
        onClose={() => setConfigFor(null)}
        onConfirm={(id, cfg) => {
          void local.select(id, cfg);
          setConfigFor(null);
        }}
      />
      {meta && <HowTo gameId={meta.id} open={how} onClose={() => setHow(false)} />}
    </Screen>
  );
}

export function LocalPlay() {
  const t = useT();
  const nav = useNavigate();
  const local = useLocal();
  useLocal((s) => s.rev);
  const [how, setHow] = useState(false);
  const [quit, setQuit] = useState(false);
  useEffect(() => {
    void local.restore();
  }, [local]);
  useEffect(() => {
    if (local.restored && !local.runner) nav('/local', { replace: true });
  }, [local.restored, local.runner, nav]);
  if (!local.runner || !local.module) return null;
  const meta = local.module.meta;
  const result = local.session.result;
  return (
    <Screen
      family={meta.family}
      title={
        <span className="flex items-center gap-2">
          <span className="truncate">{t(`game.${meta.id}.name`)}</span>
        </span>
      }
      headerEnd={
        <>
          <IconButton label={t('how.title')} icon={IconHelp} onClick={() => setHow(true)} />
          <IconButton label={t('lobby.stopGame')} icon={IconClose} onClick={() => setQuit(true)} />
        </>
      }
      footer={
        result ? (
          <div className="grid grid-cols-2 gap-2">
            <Button size="lg" onClick={() => void local.next()} data-testid="next-round">
              <IconRepeat size={20} /> {t('results.next')}
            </Button>
            <Button
              variant="secondary"
              size="lg"
              onClick={() => {
                local.toSetup();
                nav('/local');
              }}
              data-testid="to-lobby"
            >
              {t('results.toSetup')}
            </Button>
          </div>
        ) : undefined
      }
    >
      {result ? (
        <ResultsView result={result} players={local.session.players} me={null} session={local.session} />
      ) : (
        <LocalStage key={local.session.round} />
      )}
      <HowTo gameId={meta.id} open={how} onClose={() => setHow(false)} />
      <Sheet
        open={quit}
        onClose={() => setQuit(false)}
        title={t('lobby.stopGame')}
        footer={
          <>
            <Button
              variant="danger"
              size="lg"
              block
              onClick={() => {
                local.toSetup();
                nav('/local');
              }}
            >
              <IconStop size={20} /> {t('lobby.stopGame')}
            </Button>
            <Button variant="secondary" block onClick={() => setQuit(false)}>
              {t('common.cancel')}
            </Button>
          </>
        }
      >
        <p className="text-muted leading-7">{t('local.quitConfirm')}</p>
      </Sheet>
    </Screen>
  );
}
