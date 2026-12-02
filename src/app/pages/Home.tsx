import { useEffect, useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router';
import { useIdentity } from '@/core/identity/store';
import { CODE_RE, normalizeCode } from '@/core/net/code';
import { FAMILIES, gamesOf } from '@/games/registry';
import { useNum, useT } from '@/i18n';
import { Avatar, Badge, Button, Card, Notice, Screen, SectionTitle, Sheet, TextField } from '@/ui/kit';
import { IconForward, IconGlobe, IconKey, IconPencil, IconPhone, IconSettings } from '@/ui/icons';
import { FAMILY_ICON } from '../familyIcons';
import { GameCard } from '../components/GamePicker';
import { useSettings } from '../settings';
import { HowTo } from '../components/HowTo';

export function Home() {
  const t = useT();
  const num = useNum();
  const nav = useNavigate();
  const name = useIdentity((s) => s.name)!;
  const [joinOpen, setJoinOpen] = useState(false);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [createFailed, setCreateFailed] = useState(false);
  const [how, setHow] = useState<string | null>(null);
  const valid = CODE_RE.test(code);
  const total = FAMILIES.reduce((s, f) => s + gamesOf(f.id).length, 0);
  // connect to the signalling relays while the player is still choosing, so creating or joining a
  // lobby doesn't start with 1–5 s of relay handshakes (the network code itself stays lazy-loaded)
  useEffect(() => {
    const id = setTimeout(
      () => void import('@/core/net/factory').then((m) => m.prewarmTransport(useSettings.getState())),
      300,
    );
    return () => clearTimeout(id);
  }, []);

  return (
    <Screen
      title={<span className="font-display text-2xl">{t('app.name')}</span>}
      headerEnd={
        <Link
          to="/settings"
          aria-label={t('settings.title')}
          className="border-hairline bg-surface-2 pressable flex h-10 items-center gap-2 rounded-full border py-1 ps-1 pe-3"
          data-testid="me-chip"
        >
          <Avatar name={name} size={32} />
          <span className="max-w-24 truncate text-sm font-medium">{name}</span>
        </Link>
      }
    >
      <section className="animate-pop flex flex-col gap-3">
        <div className="pt-2 pb-2">
          <h2 className="font-display text-4xl">{t('home.hello')}</h2>
          <p className="text-muted mt-2 text-sm leading-7">{t('home.tagline')}</p>
        </div>
        <Button
          size="xl"
          block
          loading={busy}
          data-testid="create-lobby"
          className="h-18 justify-start gap-4 px-5 text-start"
          onClick={async () => {
            setBusy(true);
            setCreateFailed(false);
            try {
              const { useOnline } = await import('../online');
              const c = await useOnline.getState().createLobby();
              nav(`/lobby/${c}`);
            } catch {
              setCreateFailed(true);
            } finally {
              setBusy(false);
            }
          }}
        >
          <IconGlobe size={24} />
          <span className="flex flex-1 flex-col gap-1 leading-tight">
            <span className="text-lg">{t('home.create')}</span>
            <span className="text-sm font-normal opacity-75">{t('home.createHint')}</span>
          </span>
          <IconForward size={20} className="opacity-60" />
        </Button>
        {createFailed && (
          <div role="alert" className="animate-pop">
            <Notice tone="danger">{t('home.createFailed')}</Notice>
          </div>
        )}
        <div className="grid grid-cols-2 gap-3">
          <ActionTile
            icon={<IconKey size={20} />}
            label={t('home.join')}
            hint={t('home.joinHint')}
            onClick={() => setJoinOpen(true)}
            testId="open-join"
          />
          <ActionTile
            icon={<IconPhone size={20} />}
            label={t('home.local')}
            hint={t('home.localHint')}
            onClick={() => nav('/local')}
            testId="pass-and-play"
          />
        </div>
      </section>

      <div className="grid grid-cols-2 gap-3">
        <Link
          to="/custom"
          className="surface pressable flex h-14 items-center gap-3 rounded-xl px-4 text-sm font-medium"
        >
          <IconPencil size={18} className="text-muted" /> {t('home.custom')}
        </Link>
        <Link
          to="/settings"
          className="surface pressable flex h-14 items-center gap-3 rounded-xl px-4 text-sm font-medium"
        >
          <IconSettings size={18} className="text-muted" /> {t('settings.title')}
        </Link>
      </div>

      <SectionTitle className="mt-6">{t('home.allGames', { n: num(total) })}</SectionTitle>
      {FAMILIES.map((f) => {
        const Icon = FAMILY_ICON[f.id];
        return (
          <section key={f.id} data-family={f.id} className="mt-2 flex flex-col gap-2">
            <div className="flex items-center gap-3 pb-1">
              <Icon size={20} className="text-accent" />
              <div className="min-w-0 flex-1">
                <h3 className="text-base leading-6 font-semibold">{t(`family.${f.id}`)}</h3>
                <p className="text-muted text-xs leading-5">{t(`family.${f.id}.desc`)}</p>
              </div>
              <Badge>{num(gamesOf(f.id).length)}</Badge>
            </div>
            <div className="stagger flex flex-col gap-2">
              {gamesOf(f.id).map((g) => (
                <GameCard key={g.id} meta={g} onClick={() => setHow(g.id)} />
              ))}
            </div>
          </section>
        );
      })}
      <p className="text-muted py-4 text-center text-xs">{t('home.footer')}</p>

      <Sheet
        open={joinOpen}
        onClose={() => setJoinOpen(false)}
        title={t('home.join')}
        footer={
          <Button
            size="lg"
            block
            disabled={!valid}
            onClick={() => nav(`/join/${code}`)}
            data-testid="join-submit"
          >
            {t('home.joinGo')}
          </Button>
        }
      >
        <Card className="bg-surface-2 flex flex-col gap-3">
          <TextField
            label={t('home.codeLabel')}
            value={code}
            onChange={(e) => setCode(normalizeCode(e.target.value))}
            inputMode="text"
            autoCapitalize="characters"
            autoComplete="off"
            autoFocus
            maxLength={4}
            className="ltr h-16 text-center font-mono text-3xl tracking-[0.4em]"
            placeholder="K7QM"
            data-testid="join-code"
          />
        </Card>
      </Sheet>
      {how && <HowTo gameId={how} open onClose={() => setHow(null)} />}
    </Screen>
  );
}

function ActionTile({
  icon,
  label,
  hint,
  onClick,
  testId,
}: {
  icon: ReactNode;
  label: string;
  hint: string;
  onClick: () => void;
  testId: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      data-testid={testId}
      className="surface pressable hover:bg-surface-2 flex min-h-28 flex-col items-start justify-between gap-4 rounded-[var(--radius-card)] p-4 text-start"
    >
      <span className="text-muted">{icon}</span>
      <span className="flex flex-col gap-1">
        <span className="font-semibold">{label}</span>
        <span className="text-muted text-xs leading-5">{hint}</span>
      </span>
    </button>
  );
}
