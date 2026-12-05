import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { canStart } from '@/core/lobby/lobby';
import { HOST_GRACE_MS } from '@/core/lobby/client';
import { META, type GameId } from '@/games/meta';
import { useErr, useNum, useT } from '@/i18n';
import { play } from '@/lib/fx';
import { useTicker } from '@/lib/hooks';
import {
  IconBan,
  IconCheck,
  IconCopy,
  IconCrown,
  IconDoor,
  IconGamepad,
  IconHelp,
  IconLock,
  IconPlay,
  IconQr,
  IconRepeat,
  IconSettings,
  IconShare,
  IconSliders,
  IconStop,
  IconWifiOff,
} from '@/ui/icons';
import {
  Badge,
  Button,
  Card,
  IconButton,
  ListItem,
  ListRow,
  Notice,
  PlayerChip,
  Screen,
  SectionTitle,
  Sheet,
  StatusDot,
  Toggle,
} from '@/ui/kit';
import { useOnline } from '../online';
import { GameCard, GameConfigSheet, GamePicker } from '../components/GamePicker';
import { HowTo } from '../components/HowTo';
import { Qr } from '../components/Qr';
import { Awards, ResultsView, Scoreboard } from '../components/Results';
import { JoinProgress, NetActivity } from '../components/NetActivity';
import { OnlineStage } from '../components/Stage';
import { AnimatePresence } from 'motion/react';

export function inviteLink(code: string) {
  return `${location.origin}${location.pathname}#/join/${code}`;
}

export function JoinPage() {
  const { code = '' } = useParams();
  const nav = useNavigate();
  const join = useOnline((s) => s.join);
  useEffect(() => {
    join(code.toUpperCase());
    nav(`/lobby/${code.toUpperCase()}`, { replace: true });
  }, [code, join, nav]);
  return null;
}

export function LobbyPage() {
  const t = useT();
  const num = useNum();
  const errText = useErr();
  const nav = useNavigate();
  const { code = '' } = useParams();
  const store = useOnline();
  const { state, module, role } = store;
  const [picker, setPicker] = useState(false);
  const [configFor, setConfigFor] = useState<string | null>(null);
  const [playerMenu, setPlayerMenu] = useState<string | null>(null);
  const [how, setHow] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [copied, setCopied] = useState<'code' | 'link' | null>(null);
  const [showQr, setShowQr] = useState(true);
  const [since] = useState(() => Date.now());
  /** what the ready button shows before the host confirms it (optimistic: a tap feels instant) */
  const [optReady, setOptReady] = useState<boolean | null>(null);
  /** which host action is waiting for its reply (its button shows a spinner meanwhile) */
  const [busy, setBusy] = useState<'start' | 'next' | 'toLobby' | null>(null);
  const pending = state?.pending ?? 0;
  useEffect(() => {
    // the reply arrived (or we gave up): the room's real state takes over again
    if (pending === 0) {
      setOptReady(null);
      setBusy(null);
    }
  }, [pending]);
  const hostAction = (type: 'start' | 'next' | 'toLobby') => {
    setBusy(type);
    store.lobbyAction({ type });
  };

  useEffect(() => {
    if (store.code !== code) void store.resume(code);
  }, [code, store]);
  useEffect(() => {
    if (!copied) return;
    const id = setTimeout(() => setCopied(null), 2000);
    return () => clearTimeout(id);
  }, [copied]);

  const lobby = state?.lobby ?? null;
  const me = state?.playerId ?? null;
  const isHost = !!lobby && lobby.hostId === me;
  useTicker(state?.status === 'connecting' || state?.status === 'host-lost', 1000);

  const leave = () => {
    store.leave();
    nav('/');
  };

  if (
    state &&
    (state.status === 'kicked' ||
      state.status === 'locked' ||
      state.status === 'in-game' ||
      state.status === 'full')
  ) {
    return (
      <Screen title={t('app.name')}>
        <div className="animate-pop flex flex-1 flex-col items-center justify-center gap-5 text-center">
          <span className="bg-danger/12 text-danger grid size-24 place-items-center rounded-3xl">
            <IconDoor size={44} />
          </span>
          <h2 className="text-2xl font-black" data-testid="denied">
            {t(`lobby.denied.${state.status}`)}
          </h2>
          <Button size="lg" onClick={leave}>
            {t('common.home')}
          </Button>
        </div>
      </Screen>
    );
  }

  if (!state || state.status === 'connecting' || !lobby) {
    const slow = Date.now() - since > 12_000;
    return (
      <Screen title={t('lobby.connecting')} onBack={leave}>
        <div className="flex flex-1 flex-col items-center justify-center gap-5 text-center">
          <div className="relative grid size-24 place-items-center">
            <div className="border-surface-3 border-t-brand absolute inset-0 animate-spin rounded-full border-4" />
            <span className="ltr text-brand text-sm font-black tracking-widest">{code}</span>
          </div>
          <p className="text-muted max-w-xs leading-7">
            {t('lobby.connectingHint', { via: store.transportKind ?? '' })}
          </p>
          <JoinProgress hostSeen={!!state?.hostSeen} since={since} />
          {slow && <Notice tone="info">{t('lobby.connectTroubleshoot')}</Notice>}
          <Button variant="secondary" onClick={() => nav('/settings')}>
            <IconSettings size={18} /> {t('settings.network')}
          </Button>
        </div>
      </Screen>
    );
  }

  const players = lobby.players.map((p) => ({ id: p.id, name: p.name }));
  const gameMeta = lobby.game ? META[lobby.game.id as GameId] : null;
  const family = gameMeta?.family;
  const connected = lobby.players.filter((p) => p.connected).length;
  const startState = canStart(lobby);
  const meP = lobby.players.find((p) => p.id === me);
  const imReady = optReady ?? !!meP?.ready;
  const activity = <NetActivity pending={pending} pendingAt={state.pendingAt} />;

  const hostLost =
    state.status === 'host-lost' ? (
      <Notice tone="warn">
        {t('lobby.hostLost', {
          s: Math.max(0, Math.ceil((HOST_GRACE_MS - (Date.now() - (state.hostLostAt ?? Date.now()))) / 1000)),
        })}
      </Notice>
    ) : null;

  const hostName = lobby.players.find((p) => p.id === lobby.hostId)?.name ?? '';
  const notice = lobby.notice ? (
    <div data-testid="lobby-notice">
      <Notice tone="warn">{t(`lobby.notice.${lobby.notice}`, { name: hostName })}</Notice>
    </div>
  ) : null;

  // ------------------------------------------------------------------ in game
  if (lobby.status === 'playing') {
    const offline = lobby.players.filter((p) => !p.connected && p.id !== me);
    return (
      <Screen
        family={family}
        title={
          gameMeta ? (
            <span className="flex items-center gap-2">
              <span className="truncate">{t(`game.${gameMeta.id}.name`)}</span>
            </span>
          ) : (
            ''
          )
        }
        headerEnd={
          <>
            <IconButton label={t('how.title')} icon={IconHelp} onClick={() => setHow(true)} />
            <IconButton
              label={t('lobby.leaveGame')}
              icon={IconDoor}
              onClick={() => setLeaving(true)}
              data-testid="leave-game"
            />
          </>
        }
        footer={
          lobby.result && isHost ? (
            <div className="grid grid-cols-2 gap-2">
              <Button
                size="lg"
                loading={busy === 'next'}
                onClick={() => hostAction('next')}
                data-testid="next-round"
              >
                <IconRepeat size={20} /> {t('results.next')}
              </Button>
              <Button
                variant="secondary"
                size="lg"
                loading={busy === 'toLobby'}
                onClick={() => hostAction('toLobby')}
                data-testid="to-lobby"
              >
                {t('results.toLobby')}
              </Button>
            </div>
          ) : lobby.result ? (
            <Notice>{t('results.waitHost')}</Notice>
          ) : undefined
        }
      >
        {activity}
        {hostLost}
        {lobby.notice === 'hostHandedOver' && notice}
        {!lobby.result && offline.length > 0 && (
          <div
            className="border-hairline bg-surface-2/70 text-muted flex items-center gap-2 rounded-2xl border px-3 py-2 text-xs leading-6"
            data-testid="away-banner"
          >
            <IconWifiOff size={16} className="shrink-0" />
            {t('lobby.awaySkipped', { names: offline.map((p) => p.name).join('، ') })}
          </div>
        )}
        {lobby.result ? (
          <ResultsView result={lobby.result} players={players} me={me} session={lobby} />
        ) : module && me ? (
          <OnlineStage
            module={module}
            view={state.view}
            me={me}
            isHost={isHost}
            players={players}
            dispatch={(a) => store.gameAction(a)}
            now={store.now}
            lastError={state.lastError}
            errorParams={state.errorParams}
            errorAt={state.errorAt}
          />
        ) : (
          <Notice>{t('common.loading')}</Notice>
        )}
        {isHost && !lobby.result && (
          <Button
            variant="ghost"
            loading={busy === 'toLobby'}
            onClick={() => hostAction('toLobby')}
            className="text-danger mt-4"
          >
            <IconStop size={18} /> {t('lobby.stopGame')}
          </Button>
        )}
        {gameMeta && <HowTo gameId={gameMeta.id} open={how} onClose={() => setHow(false)} />}
        <Sheet
          open={leaving}
          onClose={() => setLeaving(false)}
          title={t('lobby.leaveGame')}
          footer={
            <>
              <Button variant="danger" size="lg" block onClick={leave} data-testid="confirm-leave">
                <IconDoor size={20} /> {t('lobby.leaveGame')}
              </Button>
              <Button variant="secondary" block onClick={() => setLeaving(false)}>
                {t('common.cancel')}
              </Button>
            </>
          }
        >
          <p className="text-muted leading-7">{isHost ? t('lobby.leaveHostHint') : t('lobby.leaveHint')}</p>
        </Sheet>
      </Screen>
    );
  }

  // ------------------------------------------------------------------ lobby
  const share = async () => {
    const url = inviteLink(lobby.code);
    try {
      if (navigator.share)
        await navigator.share({
          title: t('app.name'),
          text: t('lobby.shareText', { code: lobby.code }),
          url,
        });
      else {
        await navigator.clipboard.writeText(url);
        setCopied('link');
      }
    } catch {
      /* cancelled */
    }
  };
  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(lobby.code);
      setCopied('code');
    } catch {
      /* clipboard blocked */
    }
  };

  const menuPlayer = lobby.players.find((p) => p.id === playerMenu);

  return (
    <Screen
      title={t('lobby.title')}
      onBack={leave}
      footer={
        isHost ? (
          <Button
            size="xl"
            block
            disabled={startState !== 'ok'}
            loading={busy === 'start'}
            onClick={() => hostAction('start')}
            data-testid="start-game"
          >
            {startState === 'no-game' ? (
              t('lobby.pickFirst')
            ) : startState === 'not-ready' ? (
              t('lobby.waitReady')
            ) : (
              <>
                <IconPlay size={22} /> {t('lobby.start')}
              </>
            )}
          </Button>
        ) : (
          <Button
            size="xl"
            block
            variant={imReady ? 'success' : 'primary'}
            aria-pressed={imReady}
            onClick={() => {
              // optimistic: flip at once, the host's lobby update confirms it (or puts it back)
              setOptReady(!imReady);
              play('tap');
              store.lobbyAction({ type: 'ready', ready: !imReady });
            }}
            data-testid="ready"
          >
            {imReady ? (
              <>
                <IconCheck size={22} className="animate-pop-in" /> {t('lobby.imReady')}
              </>
            ) : (
              t('lobby.ready')
            )}
          </Button>
        )
      }
    >
      {activity}
      {hostLost}
      {notice}
      {state.lastError && <Notice tone="danger">{errText(state.lastError, state.errorParams)}</Notice>}

      <Card className="animate-pop flex flex-col items-center gap-3 overflow-hidden text-center">
        <span className="text-muted text-sm font-bold">{t('lobby.code')}</span>
        <button
          type="button"
          onClick={copyCode}
          className="pressable ltr text-brand rounded-[14px] px-3 text-5xl font-bold tracking-[0.3em]"
          aria-label={t('lobby.copyCode')}
          data-testid="lobby-code"
        >
          {lobby.code}
        </button>
        <span className="text-muted -mt-1 flex h-5 items-center gap-1 text-xs" aria-live="polite">
          {copied === 'code' ? (
            <>
              <IconCheck size={14} className="text-success" /> {t('lobby.copied')}
            </>
          ) : (
            <>
              <IconCopy size={14} /> {t('lobby.tapToCopy')}
            </>
          )}
        </span>
        {showQr && (
          <div className="animate-pop">
            <Qr text={inviteLink(lobby.code)} size={168} />
          </div>
        )}
        <div className="grid w-full grid-cols-[1fr_auto] gap-2">
          <Button variant="secondary" onClick={share} data-testid="share">
            <IconShare size={18} /> {copied === 'link' ? t('lobby.copied') : t('lobby.share')}
          </Button>
          <IconButton
            variant="secondary"
            label={showQr ? t('lobby.hideQr') : t('lobby.showQr')}
            icon={IconQr}
            aria-pressed={showQr}
            onClick={() => setShowQr(!showQr)}
          />
        </div>
      </Card>

      <SectionTitle
        action={
          lobby.locked ? (
            <Badge>
              <IconLock size={12} /> {t('lobby.locked')}
            </Badge>
          ) : undefined
        }
      >
        {t('lobby.players', { n: connected })}
      </SectionTitle>
      <div className="ios-group flex flex-col" data-testid="player-list">
        <AnimatePresence initial={false}>
          {lobby.players.map((p) => {
            const ready = p.id === lobby.hostId || (p.id === me ? imReady : p.ready);
            return (
              <ListItem key={p.id} className="[--sep-inset:64px]">
                <PlayerChip
                  name={p.name}
                  muted={!p.connected}
                  testId={`player-${p.name}`}
                  onClick={isHost && p.id !== me ? () => setPlayerMenu(p.id) : undefined}
                  badges={
                    <span className="flex items-center gap-1">
                      {p.id === lobby.hostId && (
                        <Badge className="text-brand">
                          <IconCrown size={12} /> {t('lobby.host')}
                        </Badge>
                      )}
                      {p.id === me && <Badge>{t('lobby.you')}</Badge>}
                      {!p.connected && (
                        <Badge>
                          <IconWifiOff size={12} />
                        </Badge>
                      )}
                    </span>
                  }
                  trailing={
                    <StatusDot
                      tone={!p.connected ? 'off' : ready ? 'ok' : 'wait'}
                      label={
                        !p.connected
                          ? t('lobby.statusOffline')
                          : ready
                            ? t('lobby.statusReady')
                            : t('lobby.statusWaiting')
                      }
                    />
                  }
                />
              </ListItem>
            );
          })}
        </AnimatePresence>
      </div>
      {isHost && (
        <Toggle
          label={t('lobby.lock')}
          hint={t('lobby.lockHint')}
          checked={lobby.locked}
          onChange={(v) => store.lobbyAction({ type: 'lock', locked: v })}
        />
      )}

      <SectionTitle>{t('lobby.game')}</SectionTitle>
      {gameMeta ? (
        <div className="flex flex-col gap-2" data-family={gameMeta.family}>
          <div data-testid="selected-game" className="sr-only">
            {t(`game.${gameMeta.id}.name`)}
          </div>
          <GameCard
            meta={gameMeta}
            selected
            testId="selected-game-card"
            onClick={isHost ? () => setConfigFor(gameMeta.id) : () => setHow(true)}
          />
          <div className="grid grid-cols-2 gap-2">
            <Button variant="secondary" onClick={() => setHow(true)}>
              <IconHelp size={18} /> {t('how.short')}
            </Button>
            {isHost ? (
              <Button variant="secondary" onClick={() => setConfigFor(gameMeta.id)}>
                <IconSliders size={18} /> {t('lobby.configure')}
              </Button>
            ) : (
              <span />
            )}
          </div>
        </div>
      ) : (
        <Card className="text-muted flex flex-col items-center gap-2 py-6 text-center">
          <IconGamepad size={32} className="text-brand" />
          {isHost ? t('lobby.pickHint') : t('lobby.hostPicking')}
        </Card>
      )}
      {isHost && (
        <Button variant="secondary" onClick={() => setPicker(true)} data-testid="pick-game">
          <IconGamepad size={20} /> {gameMeta ? t('lobby.changeGame') : t('lobby.pickGame')}
        </Button>
      )}

      {lobby.round > 0 && (
        <>
          <SectionTitle>{t('results.session', { n: num(lobby.round) })}</SectionTitle>
          <Scoreboard players={players} scores={lobby.scores} />
          <Awards session={lobby} players={players} />
        </>
      )}

      <Sheet open={picker} onClose={() => setPicker(false)} title={t('lobby.pickGame')}>
        <GamePicker
          playerCount={connected}
          mode="online"
          selected={lobby.game?.id}
          onPick={(id) => {
            setPicker(false);
            setConfigFor(id);
          }}
        />
      </Sheet>
      <GameConfigSheet
        gameId={configFor}
        initial={lobby.game?.id === configFor ? lobby.game?.config : undefined}
        playerCount={connected}
        players={lobby.players.filter((p) => p.connected).map((p) => ({ id: p.id, name: p.name }))}
        mode="online"
        onClose={() => setConfigFor(null)}
        onConfirm={(gameId, config) => {
          store.lobbyAction({ type: 'select', gameId, config });
          setConfigFor(null);
        }}
      />
      <Sheet open={!!menuPlayer} onClose={() => setPlayerMenu(null)} title={menuPlayer?.name}>
        {menuPlayer && (
          <>
            <ListRow
              icon={IconCrown}
              label={t('lobby.makeHost')}
              hint={menuPlayer.connected ? t('lobby.makeHostHint') : t('lobby.statusOffline')}
              onClick={() => {
                if (!menuPlayer.connected) return;
                store.lobbyAction({ type: 'transfer', id: menuPlayer.id });
                setPlayerMenu(null);
              }}
            />
            <ListRow
              icon={IconBan}
              danger
              label={t('lobby.kick')}
              onClick={() => {
                store.lobbyAction({ type: 'kick', id: menuPlayer.id });
                setPlayerMenu(null);
              }}
              testId="kick"
            />
          </>
        )}
      </Sheet>
      {gameMeta && <HowTo gameId={gameMeta.id} open={how} onClose={() => setHow(false)} />}
      {role === 'host' && <p className="text-muted text-center text-xs">{t('lobby.hostHint')}</p>}
    </Screen>
  );
}
