import { useState } from 'react';
import { useNavigate } from 'react-router';
import { useIdentity } from '@/core/identity/store';
import { useT } from '@/i18n';
import { IconCheck, IconChevronDown, IconForward, IconGithub, IconGraduation } from '@/ui/icons';
import {
  Avatar,
  Button,
  Card,
  Collapse,
  Group,
  ListRow,
  Screen,
  SectionTitle,
  Segmented,
  TextField,
  Toggle,
} from '@/ui/kit';
import { cn } from '@/ui/cn';
import { THEMES, useSettings, type ThemeId, type TransportKind } from '../settings';

export function SettingsPage() {
  const [advanced, setAdvanced] = useState(() => {
    const st = useSettings.getState();
    return !!(st.turnUrl || st.turnUser || st.turnPass);
  });
  const t = useT();
  const nav = useNavigate();
  const s = useSettings();
  const name = useIdentity((x) => x.name)!;
  return (
    <Screen title={t('settings.title')} onBack={() => nav(-1)}>
      <Card className="flex items-center gap-3">
        <Avatar name={name} size={52} />
        <div className="min-w-0 flex-1">
          <b className="block truncate text-lg">{name}</b>
          <span className="text-muted text-xs">{t('settings.profile')}</span>
        </div>
        <Button variant="secondary" size="sm" onClick={() => nav('/name')} data-testid="change-name">
          {t('name.change')}
        </Button>
      </Card>

      <SectionTitle>{t('settings.look')}</SectionTitle>
      <span className="text-muted -mb-1 text-sm font-bold" id="theme-label">
        {t('settings.theme')}
      </span>
      <div role="radiogroup" aria-labelledby="theme-label" className="grid grid-cols-3 gap-2 sm:grid-cols-4">
        {(Object.keys(THEMES) as ThemeId[]).map((id) => {
          const [bg, surface, brand] = THEMES[id].swatch;
          const on = s.theme === id;
          return (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => s.set({ theme: id })}
              data-testid={`theme-${id}`}
              className={cn(
                'pressable flex min-h-12 flex-col items-stretch gap-1.5 rounded-[var(--radius-card)] border-2 p-1.5 text-[13px]',
                on ? 'border-brand bg-surface' : 'bg-surface border-transparent',
              )}
            >
              <span
                aria-hidden
                className="relative flex h-12 items-end gap-1 overflow-hidden rounded-xl p-1.5"
                style={{ background: bg, boxShadow: 'inset 0 0 0 1px rgb(128 128 128 / 0.25)' }}
              >
                <span className="h-4 flex-1 rounded-md" style={{ background: surface }} />
                <span className="size-4 rounded-full" style={{ background: brand }} />
                {on && (
                  <span
                    className="animate-pop-in absolute end-1 top-1 grid size-4 place-items-center rounded-full"
                    style={{ background: brand, color: bg }}
                  >
                    <IconCheck size={10} />
                  </span>
                )}
              </span>
              <span className="truncate text-center">{t(`theme.${id}`)}</span>
            </button>
          );
        })}
      </div>
      {s.theme === 'amoled' && <p className="text-muted -mt-1 text-xs">{t('settings.amoledHint')}</p>}
      <Segmented
        label={t('settings.lang')}
        value={s.lang}
        onChange={(lang) => s.set({ lang })}
        options={[
          { value: 'fa', label: 'فارسی' },
          { value: 'en', label: 'English' },
        ]}
      />

      <SectionTitle>{t('settings.feedback')}</SectionTitle>
      <Group>
        <Toggle label={t('settings.sound')} checked={s.sound} onChange={(sound) => s.set({ sound })} />
        <Toggle
          label={t('settings.vibration')}
          checked={s.vibration}
          onChange={(vibration) => s.set({ vibration })}
        />
      </Group>

      <SectionTitle>{t('settings.network')}</SectionTitle>
      <p className="text-muted -mt-1 text-xs leading-6">{t('settings.networkHint')}</p>
      <Segmented<TransportKind>
        value={s.transport}
        onChange={(transport) => s.set({ transport })}
        options={[
          { value: 'nostr', label: 'Nostr' },
          { value: 'mqtt', label: 'MQTT' },
          { value: 'torrent', label: 'Torrent' },
          { value: 'broadcast', label: t('settings.sameDevice') },
        ]}
      />
      {/* a relay server is for the rare network that blocks direct connections: one tap away, not on show */}
      <Group>
        <button
          type="button"
          onClick={() => setAdvanced(!advanced)}
          aria-expanded={advanced}
          className="pressable flex min-h-13 w-full items-center gap-3 px-4 text-start"
          data-testid="network-advanced"
        >
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="text-[17px] leading-6">{t('settings.advanced')}</span>
            <span className="text-muted text-[13px] leading-5">{t('settings.advancedHint')}</span>
          </span>
          <IconChevronDown
            size={18}
            className={cn(
              'text-muted transition-transform duration-200',
              advanced && '[transform:rotate(180deg)]',
            )}
          />
        </button>
      </Group>
      <Collapse open={advanced}>
        <div className="flex flex-col gap-3 pt-1">
          <TextField
            label={t('settings.turnUrl')}
            value={s.turnUrl}
            onChange={(e) => s.set({ turnUrl: e.target.value.trim() })}
            placeholder="turn:example.com:3478"
            className="ltr text-base"
          />
          <div className="grid grid-cols-2 gap-2">
            <TextField
              label={t('settings.turnUser')}
              value={s.turnUser}
              onChange={(e) => s.set({ turnUser: e.target.value })}
              className="ltr text-base"
            />
            <TextField
              label={t('settings.turnPass')}
              type="password"
              value={s.turnPass}
              onChange={(e) => s.set({ turnPass: e.target.value })}
              className="ltr text-base"
            />
          </div>
        </div>
      </Collapse>

      <SectionTitle>{t('settings.about')}</SectionTitle>
      <Group>
        <ListRow
          icon={IconGraduation}
          label={t('settings.replayTutorial')}
          onClick={() => s.set({ tutorialSeen: false })}
          trailing={<IconForward size={18} className="text-muted" />}
        />
        <ListRow
          icon={IconGithub}
          label="GitHub"
          hint={t('settings.aboutText')}
          href="https://github.com/Arta-mp/Party-Games"
          trailing={<span className="ltr text-muted text-[13px]">v{__APP_VERSION__}</span>}
        />
      </Group>
    </Screen>
  );
}
