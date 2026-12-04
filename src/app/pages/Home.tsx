import { useEffect, useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router';
import { useIdentity } from '@/core/identity/store';
import { CODE_RE, normalizeCode } from '@/core/net/code';
import { FAMILIES, gamesOf } from '@/games/registry';
import { useNum, useT } from '@/i18n';
import { Avatar, Badge, Button, Card, Group, Notice, Screen, SectionTitle, Sheet, TextField } from '@/ui/kit';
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
      large
      title={t('app.name')}
      headerEnd={
        <Link
          to="/settings"
          aria-label={t('settings.title')}
          className="bg-fill pressable flex h-10 items-center gap-2 rounded-full py-1 ps-1 pe-3"
          data-testid="me-chip"
        >
          <Avatar name={name} size={32} />
          <span className="max-w-24 truncate text-[15px] font-medium">{name}</span>
        </Link>
      }
    >
      <section className="animate-pop flex flex-col gap-3">
        <div className="pb-1">
          <h2 className="text-[22px] leading-8 font-bold">{t('home.hello')}</h2>
          <p className="text-muted mt-1 text-[15px] leading-7">{t('home.tagline')}</p>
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
          <IconGlobe size={26} weight="fill" />
          <span className="flex flex-1 flex-col gap-1 leading-tight">
            <span className="text-[17px]">{t('home.create')}</span>
            <span className="text-[13px] font-normal opacity-80">{t('home.createHint')}</span>
          </span>
          <IconForward size={20} className="opacity-70" />
        </Button>
        {createFailed && (
          <div role="alert" className="animate-pop">
            <Notice tone="danger">{t('home.createFailed')}</Notice>
          </div>
        )}
      </section>

      {/* the other ways in, as one grouped list (two big tiles were mostly empty space) */}
      <Group>
        <NavRow
          onClick={() => setJoinOpen(true)}
          testId="open-join"
          icon={<IconKey size={18} weight="fill" />}
          tint="bg-[#30d158] text-white"
          label={t('home.join')}
          hint={t('home.joinHint')}
        />
        <NavRow
          onClick={() => nav('/local')}
          testId="pass-and-play"
          icon={<IconPhone size={18} weight="fill" />}
          tint="bg-[#0a84ff] text-white"
          label={t('home.local')}
          hint={t('home.localHint')}
        />
      </Group>
      <Group>
        <NavRow
          to="/custom"
          icon={<IconPencil size={18} weight="fill" />}
          tint="bg-[#ff9f0a] text-white"
          label={t('home.custom')}
        />
        <NavRow
          to="/settings"
          icon={<IconSettings size={18} weight="fill" />}
          tint="bg-[#8e8e93] text-white"
          label={t('settings.title')}
        />
      </Group>

      <SectionTitle className="mt-6">{t('home.allGames', { n: num(total) })}</SectionTitle>
      {FAMILIES.map((f) => {
        const Icon = FAMILY_ICON[f.id];
        return (
          <section key={f.id} data-family={f.id} className="mt-2 flex flex-col gap-2">
            <div className="flex items-center gap-3 px-1 pb-1">
              <span className="bg-accent text-accent-ink grid size-[30px] shrink-0 place-items-center rounded-[8px]">
                <Icon size={18} weight="fill" />
              </span>
              <div className="min-w-0 flex-1">
                <h3 className="text-[17px] leading-6 font-semibold">{t(`family.${f.id}`)}</h3>
                <p className="text-muted text-[13px] leading-5">{t(`family.${f.id}.desc`)}</p>
              </div>
              <Badge>{num(gamesOf(f.id).length)}</Badge>
            </div>
            <div className="ios-group flex flex-col">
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

/** an iOS Settings-style navigation row: a filled glyph on a tinted tile, label (+ hint), chevron */
function NavRow({
  to,
  onClick,
  icon,
  tint,
  label,
  hint,
  testId,
}: {
  to?: string;
  onClick?: () => void;
  icon: ReactNode;
  tint: string;
  label: string;
  hint?: string;
  testId?: string;
}) {
  const body = (
    <>
      <span className={`grid size-[30px] shrink-0 place-items-center rounded-[8px] ${tint}`}>{icon}</span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-[17px] leading-6">{label}</span>
        {hint && <span className="text-muted truncate text-[13px] leading-5">{hint}</span>}
      </span>
      <IconForward size={16} className="text-muted" />
    </>
  );
  const cls = 'pressable flex min-h-13 w-full items-center gap-3 px-4 py-2 text-start [--sep-inset:58px]';
  return to ? (
    <Link to={to} className={cls} data-testid={testId}>
      {body}
    </Link>
  ) : (
    <button type="button" onClick={onClick} className={cls} data-testid={testId}>
      {body}
    </button>
  );
}
