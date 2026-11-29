import { useRef } from 'react';
import { useT } from '@/i18n';
import { useTicker } from '@/lib/hooks';
import { IconCheck, IconWifiOff } from '@/ui/icons';
import { cn } from '@/ui/cn';
import { Bar } from '@/ui/kit';

/** a reply this fast feels instant: showing a bar for it would only flicker */
const SHOW_AFTER_MS = 180;
/** after this long, say the connection is slow (so a wait never looks like a frozen app) */
const SLOW_AFTER_MS = 4000;

/**
 * A slim indeterminate bar along the top edge while a sent action waits for the host's reply, plus a
 * "slow connection" pill if the wait drags on. Fast replies (most of them) show nothing at all.
 */
export function NetActivity({ pending, pendingAt }: { pending: number; pendingAt: number | null }) {
  const t = useT();
  const busy = pending > 0 && pendingAt != null;
  useTicker(busy, 150);
  const waited = busy ? Date.now() - pendingAt : 0;
  const shown = busy && waited >= SHOW_AFTER_MS;
  const slow = busy && waited >= SLOW_AFTER_MS;
  return (
    <>
      <div
        aria-hidden
        className={cn(
          'net-bar pointer-events-none fixed inset-x-0 top-[env(safe-area-inset-top)] z-50 h-[3px] transition-opacity duration-200',
          shown ? 'opacity-100' : 'opacity-0',
        )}
        data-testid={shown ? 'net-activity' : undefined}
      />
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 top-[calc(env(safe-area-inset-top)+4.25rem)] z-50 flex justify-center"
      >
        {slow ? (
          <span className="animate-pop border-hairline bg-surface-2/95 text-muted shadow-soft flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-bold backdrop-blur">
            <IconWifiOff size={14} className="text-brand shrink-0" />
            {t('net.slow')}
          </span>
        ) : shown ? (
          <span className="sr-only">{t('net.sending')}</span>
        ) : null}
      </div>
    </>
  );
}

/**
 * Joining a room, step by step: finding the host (signalling + connection), then joining (hello →
 * welcome). The bar creeps towards each step's ceiling (it never claims to be done before it is) and
 * jumps ahead when a step really completes.
 */
export function JoinProgress({ hostSeen, since }: { hostSeen: boolean; since: number }) {
  const t = useT();
  useTicker(true, 400);
  const seenAt = useRef<number | null>(null);
  if (hostSeen && seenAt.current == null) seenAt.current = Date.now();
  const now = Date.now();
  const creep = (ms: number, tau: number) => 1 - Math.exp(-ms / tau);
  const fraction =
    seenAt.current == null
      ? 0.08 + 0.52 * creep(now - since, 4000)
      : 0.66 + 0.29 * creep(now - seenAt.current, 1500);
  const steps = [
    { key: 'join.step.find', done: hostSeen, active: !hostSeen },
    { key: 'join.step.enter', done: false, active: hostSeen },
  ];
  return (
    <div className="flex w-full max-w-xs flex-col gap-3" data-testid="join-progress">
      <div
        className="bg-surface-3 h-2 overflow-hidden rounded-full"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(fraction * 100)}
        aria-label={t('lobby.connecting')}
      >
        <Bar fraction={fraction} className="bg-accent" />
      </div>
      <ol className="flex flex-col gap-2 text-start text-sm">
        {steps.map((s) => (
          <li
            key={s.key}
            className={cn(
              'flex items-center gap-2 transition-colors duration-200',
              s.active ? 'text-text font-bold' : s.done ? 'text-success' : 'text-muted',
            )}
          >
            <span className="grid size-5 shrink-0 place-items-center">
              {s.done ? (
                <IconCheck size={16} className="animate-pop-in" />
              ) : s.active ? (
                <span className="bg-accent animate-soft-pulse size-2.5 rounded-full" />
              ) : (
                <span className="bg-surface-3 size-2 rounded-full" />
              )}
            </span>
            {t(s.key)}
          </li>
        ))}
      </ol>
    </div>
  );
}
