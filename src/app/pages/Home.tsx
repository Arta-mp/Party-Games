import { useEffect, useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router';
import { useIdentity } from '@/core/identity/store';
import { CODE_RE, normalizeCode } from '@/core/net/code';
import { FAMILIES, gamesOf } from '@/games/registry';
import { useNum, useT } from '@/i18n';
import { Avatar, Badge, Button, Card, Notice, Screen, SectionTitle, Sheet, TextField } from '@/ui/kit';
import { IconGlobe, IconKey, IconPencil, IconPhone, IconSettings, IconSparkles } from '@/ui/icons';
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
      title={
        <span className="flex items-center gap-2.5">
          <span className="bg-brand text-brand-ink shadow-glow grid size-9 place-items-center rounded-xl">
            <IconSparkles size={20} />
          </span>
          {t('app.name')}
        </span>
      }
      headerEnd={
        <Link
          to="/settings"
          aria-label={t('settings.title')}
          className="border-hairline bg-surface-2 pressable flex h-11 items-center gap-2 rounded-full border py-1 ps-1 pe-3"
          data-testid="me-chip"
        >
          <Avatar name={name} size={34} />
          <span className="max-w-24 truncate text-sm font-bold">{name}</span>
        </Link>
      }
    >
      <section className="animate-pop flex flex-col gap-3">
        <div className="px-1 pt-1">
          <h2 className="text-[1.75rem] leading-snug font-black">{t('home.hello', { name })}</h2>
          <p className="text-muted mt-1 text-sm leading-7">{t('home.tagline')}</p>
        </div>
        <Button
          size="xl"
          block
          loading={busy}
          data-testid="create-lobby"
          className="h-[4.5rem] justify-start gap-3 px-5 text-start"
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
          <span className="grid size-11 place-items-center rounded-xl bg-black/10">
            <IconGlobe size={24} />
          </span>
          <span className="flex flex-col leading-tight">
            <span>{t('home.create')}</span>
            <span className="text-sm font-semibold opacity-75">{t('home.createHint')}</span>
          </span>
        </Button>
        {createFailed && (
          <div role="alert" className="animate-pop">
            <Notice tone="danger">{t('home.createFailed')}</Notice>
          </div>
        )}
        <div className="grid grid-cols-2 gap-3">
          <ActionTile
            icon={<IconKey size={22} />}
            label={t('home.join')}
            hint={t('home.joinHint')}
            onClick={() => setJoinOpen(true)}
            testId="open-join"
          />
          <ActionTile
            icon={<IconPhone size={22} />}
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
          className="surface pressable flex h-14 items-center gap-2.5 rounded-2xl px-4 text-sm font-bold"
        >
          <IconPencil size={18} className="text-brand" /> {t('home.custom')}
        </Link>
        <Link
          to="/settings"
          className="surface pressable flex h-14 items-center gap-2.5 rounded-2xl px-4 text-sm font-bold"
        >
          <IconSettings size={18} className="text-brand" /> {t('settings.title')}
        </Link>
      </div>

      <SectionTitle className="mt-4">{t('home.allGames', { n: num(total) })}</SectionTitle>
      {FAMILIES.map((f) => (
        <section key={f.id} data-family={f.id} className="flex flex-col gap-2.5">
          <div className="flex items-center gap-3 pt-1">
            <span className="bg-accent/15 grid size-10 place-items-center rounded-xl text-xl" aria-hidden>
              {f.emoji}
            </span>
            <div className="min-w-0 flex-1">
              <h3 className="text-accent text-lg leading-6 font-black">{t(`family.${f.id}`)}</h3>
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
      ))}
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
            className="ltr h-16 text-center text-4xl tracking-[0.45em]"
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
      className="surface pressable hover:bg-surface-2 flex min-h-28 flex-col items-start justify-between gap-3 rounded-[var(--radius-card)] p-4 text-start"
    >
      <span className="bg-brand/15 text-brand grid size-11 place-items-center rounded-xl">{icon}</span>
      <span className="flex flex-col">
        <span className="font-black">{label}</span>
        <span className="text-muted text-xs leading-5">{hint}</span>
      </span>
    </button>
  );
}
