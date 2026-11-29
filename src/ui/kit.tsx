import { cva, type VariantProps } from 'class-variance-authority';
import { AnimatePresence, m } from 'motion/react';
import {
  forwardRef,
  useEffect,
  useId,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type ComponentType,
  type HTMLAttributes,
  type InputHTMLAttributes,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react';
import { avatarColor, initials } from '@/core/identity/identity';
import { useNum, useT } from '@/i18n';
import { cn } from './cn';
import { IconAlert, IconBack, IconBan, IconCheck, IconClose, IconInfo, IconMinus, IconPlus } from './icons';
import { EASE_OUT, prefersReducedMotion } from './motion';

/** shared motion curve (see ./motion.ts; exits run at ~70% of the entry time) */
const EASE = EASE_OUT;

// ------------------------------------------------------------------ Button
export const buttonVariants = cva(
  'relative inline-flex select-none items-center justify-center gap-2 rounded-2xl font-bold transition-[transform,background-color,box-shadow,opacity,filter] duration-150 ease-[var(--ease-out)] active:scale-[.97] disabled:pointer-events-none disabled:opacity-45',
  {
    variants: {
      variant: {
        primary:
          'bg-accent text-accent-ink shadow-glow [background-image:linear-gradient(180deg,rgb(255_255_255/.2),transparent_60%)] hover:brightness-105',
        secondary: 'border border-hairline bg-surface-2 text-text shadow-soft hover:bg-surface-3',
        ghost: 'text-text hover:bg-surface-2 active:bg-surface-2',
        outline: 'border-2 border-accent/70 bg-accent/5 text-accent hover:bg-accent/10',
        danger:
          'bg-danger text-white shadow-soft [background-image:linear-gradient(180deg,rgb(255_255_255/.14),transparent_60%)]',
        success:
          'bg-success text-bg shadow-soft [background-image:linear-gradient(180deg,rgb(255_255_255/.18),transparent_60%)]',
      },
      size: {
        sm: 'h-12 px-4 text-sm',
        md: 'h-12 px-5 text-base',
        lg: 'h-14 px-6 text-lg',
        xl: 'h-16 px-6 text-xl',
        icon: 'size-12 text-xl',
      },
      block: { true: 'w-full', false: '' },
    },
    defaultVariants: { variant: 'primary', size: 'md', block: false },
  },
);

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> &
  VariantProps<typeof buttonVariants> & {
    /**
     * waiting for something that may take a while or fail: the label fades out for a spinner, the
     * button keeps its size (no layout jump) and ignores further taps, but stays at full strength
     * (it isn't disabled, it's working)
     */
    loading?: boolean;
  };

const SPINNER_TONE: Record<string, string> = {
  primary: 'text-accent-ink',
  secondary: 'text-text',
  ghost: 'text-text',
  outline: 'text-accent',
  danger: 'text-white',
  success: 'text-bg',
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { className, variant, size, block, type = 'button', loading = false, onClick, children, ...props },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      aria-busy={loading || undefined}
      className={cn(
        buttonVariants({ variant, size, block }),
        loading &&
          'pointer-events-none text-transparent [&>*:not([data-spinner])]:opacity-0',
        className,
      )}
      onClick={loading ? undefined : onClick}
      {...props}
    >
      {children}
      {loading && (
        <span
          aria-hidden
          data-spinner
          className={cn(
            'animate-pop-in absolute inset-0 grid place-items-center',
            SPINNER_TONE[variant ?? 'primary'],
          )}
        >
          <span className="btn-spinner size-6 rounded-full border-[3px] border-current border-t-transparent" />
        </span>
      )}
    </button>
  );
});

/** square icon-only button; `label` is required (screen readers and long-press tooltips) */
export const IconButton = forwardRef<
  HTMLButtonElement,
  Omit<ButtonProps, 'size' | 'children'> & { label: string; icon: ComponentType<{ size?: number }> }
>(function IconButton({ label, icon: Icon, variant = 'ghost', className, ...props }, ref) {
  return (
    <Button
      ref={ref}
      variant={variant}
      size="icon"
      aria-label={label}
      title={label}
      className={cn('rounded-xl', className)}
      {...props}
    >
      <Icon size={22} />
    </Button>
  );
});

// ------------------------------------------------------------------ Card
export function Card({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('surface rounded-[var(--radius-card)] p-4', className)} {...props} />;
}

export function Badge({ className, ...props }: HTMLAttributes<HTMLSpanElement>) {
  return (
    <span
      className={cn(
        'border-hairline bg-surface-2 text-muted inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-bold whitespace-nowrap',
        className,
      )}
      {...props}
    />
  );
}

export function Notice({
  tone = 'info',
  children,
}: {
  tone?: 'info' | 'warn' | 'danger' | 'success';
  children: ReactNode;
}) {
  const tones = {
    info: 'border-accent/30 bg-accent/8',
    warn: 'border-brand/45 bg-brand/10',
    danger: 'border-danger/45 bg-danger/10',
    success: 'border-success/45 bg-success/10',
  };
  const icons = { info: IconInfo, warn: IconAlert, danger: IconBan, success: IconCheck };
  const iconTone = {
    info: 'text-accent',
    warn: 'text-brand',
    danger: 'text-danger',
    success: 'text-success',
  };
  const Icon = icons[tone];
  return (
    <div
      className={cn('flex items-start gap-2.5 rounded-2xl border px-3.5 py-3 text-sm leading-7', tones[tone])}
      role="status"
    >
      <Icon size={18} className={cn('mt-1.5', iconTone[tone])} />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

// ------------------------------------------------------------------ Avatar / PlayerChip
export function Avatar({ name, size = 40, className }: { name: string; size?: number; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        'inline-grid shrink-0 place-items-center rounded-full font-black text-black/80 shadow-[inset_0_-2px_0_rgb(0_0_0/.12),inset_0_1px_0_rgb(255_255_255/.35)]',
        className,
      )}
      style={{ width: size, height: size, background: avatarColor(name), fontSize: size * 0.42 }}
    >
      {initials(name)}
    </span>
  );
}

export function PlayerChip({
  name,
  badges,
  muted,
  selected,
  onClick,
  trailing,
  className,
  testId,
}: {
  name: string;
  badges?: ReactNode;
  muted?: boolean;
  selected?: boolean;
  onClick?: () => void;
  trailing?: ReactNode;
  className?: string;
  testId?: string;
}) {
  const Comp = onClick ? 'button' : 'div';
  return (
    <Comp
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      data-testid={testId}
      aria-pressed={onClick ? selected : undefined}
      className={cn(
        'surface flex min-h-14 w-full items-center gap-3 rounded-2xl px-3 py-2 text-start',
        onClick && 'pressable hover:bg-surface-2',
        muted && 'opacity-45',
        selected && 'border-accent bg-accent/12 ring-accent/60 ring-2',
        className,
      )}
    >
      <Avatar name={name} />
      <span className="min-w-0 flex-1 truncate font-bold">{name}</span>
      {badges}
      {trailing}
    </Comp>
  );
}

/** small "ready / waiting / offline" status dot with a text label for screen readers */
export function StatusDot({ tone, label }: { tone: 'ok' | 'wait' | 'off'; label: string }) {
  return (
    <span
      role="img"
      aria-label={label}
      title={label}
      className={cn(
        'inline-block size-3 shrink-0 rounded-full ring-4',
        tone === 'ok' && 'bg-success ring-success/15',
        tone === 'wait' && 'bg-brand ring-brand/15 animate-soft-pulse',
        tone === 'off' && 'bg-muted/60 ring-muted/10',
      )}
    />
  );
}

// ------------------------------------------------------------------ Screen layout
export function Screen({
  title,
  onBack,
  family,
  children,
  footer,
  headerEnd,
  className,
}: {
  title?: ReactNode;
  onBack?: () => void;
  family?: string;
  children: ReactNode;
  footer?: ReactNode;
  headerEnd?: ReactNode;
  className?: string;
}) {
  const t = useT();
  return (
    <div data-family={family} className="app-backdrop min-h-dvh">
      <div className="mx-auto flex min-h-dvh w-full max-w-lg flex-col">
        {(title || onBack || headerEnd) && (
          <header className="safe-top border-hairline bg-bg/75 sticky top-0 z-20 border-b backdrop-blur-xl">
            <div className="flex h-16 items-center gap-1.5 px-3">
              {onBack && <IconButton label={t('common.back')} icon={IconBack} onClick={onBack} />}
              <h1 className={cn('min-w-0 flex-1 truncate text-xl font-black', !onBack && 'ps-1')}>{title}</h1>
              {headerEnd && <div className="flex items-center gap-1">{headerEnd}</div>}
            </div>
          </header>
        )}
        <main className={cn('animate-page flex flex-1 flex-col gap-4 px-4 pt-4 pb-6', className)}>
          {children}
        </main>
        {footer && (
          <footer className="safe-bottom border-hairline bg-bg/80 sticky bottom-0 z-20 flex flex-col gap-2 border-t px-4 pt-3 backdrop-blur-xl">
            {footer}
          </footer>
        )}
      </div>
    </div>
  );
}

export function SectionTitle({
  children,
  className,
  action,
}: {
  children: ReactNode;
  className?: string;
  action?: ReactNode;
}) {
  return (
    <div className={cn('mt-2 flex items-center gap-2', className)}>
      <h2 className="text-muted flex min-w-0 flex-1 items-center gap-2 text-sm font-black">{children}</h2>
      {action}
    </div>
  );
}

/** a tappable list row (settings, menus): leading icon, label + hint, trailing content */
export function ListRow({
  icon: Icon,
  label,
  hint,
  trailing,
  onClick,
  href,
  danger,
  testId,
}: {
  icon?: ComponentType<{ size?: number; className?: string }>;
  label: ReactNode;
  hint?: ReactNode;
  trailing?: ReactNode;
  onClick?: () => void;
  href?: string;
  danger?: boolean;
  testId?: string;
}) {
  const body = (
    <>
      {Icon && (
        <span
          className={cn(
            'grid size-10 shrink-0 place-items-center rounded-xl',
            danger ? 'bg-danger/12 text-danger' : 'bg-accent/12 text-accent',
          )}
        >
          <Icon size={20} />
        </span>
      )}
      <span className="flex min-w-0 flex-1 flex-col">
        <span className={cn('font-bold', danger && 'text-danger')}>{label}</span>
        {hint && <span className="text-muted text-xs leading-5">{hint}</span>}
      </span>
      {trailing}
    </>
  );
  const cls = 'surface pressable flex min-h-16 w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-start';
  if (href)
    return (
      <a href={href} target="_blank" rel="noreferrer" className={cls} data-testid={testId}>
        {body}
      </a>
    );
  return (
    <button type="button" onClick={onClick} className={cls} data-testid={testId}>
      {body}
    </button>
  );
}

// ------------------------------------------------------------------ Sheet (bottom sheet dialog)
export function Sheet({
  open,
  onClose,
  title,
  children,
  footer,
}: {
  open: boolean;
  onClose: () => void;
  title?: ReactNode;
  children: ReactNode;
  /** sticky actions at the bottom of the sheet (the primary action stays in thumb reach) */
  footer?: ReactNode;
}) {
  const id = useId();
  const t = useT();
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);
  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center"
          role="dialog"
          aria-modal
          aria-labelledby={title ? id : undefined}
        >
          <m.button
            type="button"
            aria-label="close"
            tabIndex={-1}
            className="absolute inset-0 bg-[var(--scrim)] backdrop-blur-[2px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.15 } }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
          />
          <m.div
            className="border-hairline bg-surface shadow-lift relative flex max-h-[90dvh] w-full max-w-lg flex-col rounded-t-[28px] border"
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%', transition: { duration: 0.18, ease: 'easeIn' } }}
            transition={{ duration: 0.28, ease: EASE }}
          >
            <div className="bg-border mx-auto mt-2.5 h-1.5 w-11 shrink-0 rounded-full" aria-hidden />
            <div className="flex shrink-0 items-center gap-2 px-4 pt-2 pb-1">
              {title && (
                <h2 id={id} className="min-w-0 flex-1 text-lg font-black">
                  {title}
                </h2>
              )}
              <IconButton
                label={t('common.close')}
                icon={IconClose}
                className="ms-auto -me-2"
                onClick={onClose}
              />
            </div>
            <div
              className={cn('flex flex-col gap-3 overflow-y-auto px-4 pt-1', footer ? 'pb-3' : 'safe-bottom')}
            >
              {children}
            </div>
            {footer && (
              <div className="safe-bottom border-hairline flex shrink-0 flex-col gap-2 border-t px-4 pt-3">
                {footer}
              </div>
            )}
          </m.div>
        </div>
      )}
    </AnimatePresence>
  );
}

// ------------------------------------------------------------------ form controls
export const TextField = forwardRef<
  HTMLInputElement,
  InputHTMLAttributes<HTMLInputElement> & { label?: string; hint?: string }
>(function TextField({ label, hint, className, id, ...props }, ref) {
  const auto = useId();
  const fid = id ?? auto;
  return (
    <label htmlFor={fid} className="flex flex-col gap-1.5">
      {label && <span className="text-muted text-sm font-bold">{label}</span>}
      <input
        ref={ref}
        id={fid}
        className={cn(
          'border-hairline bg-surface-2 placeholder:text-muted/60 focus:border-accent focus:ring-accent/15 h-14 rounded-2xl border px-4 text-lg font-semibold transition-[border-color,box-shadow] duration-150 outline-none focus:ring-4 disabled:opacity-50',
          className,
        )}
        {...props}
      />
      {hint && <span className="text-muted text-xs leading-5">{hint}</span>}
    </label>
  );
});

/** first repeat after this long a press, then faster and faster */
const HOLD_DELAY_MS = 380;
const HOLD_SLOW_MS = 110;
const HOLD_FAST_MS = 45;

/**
 * Press-and-hold auto-repeat for +/− buttons: one step on press, then repeating (accelerating, and
 * with bigger jumps on long holds) until released or the limit is reached. Keyboard clicks step once.
 */
export function useHoldRepeat(stepOnce: (repeat: number) => boolean) {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fn = useRef(stepOnce);
  fn.current = stepOnce;
  const stop = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };
  useEffect(() => stop, []);
  const run = (n: number) => {
    timer.current = setTimeout(
      () => {
        if (fn.current(n)) run(n + 1);
        else stop();
      },
      n === 1 ? HOLD_DELAY_MS : n < 8 ? HOLD_SLOW_MS : HOLD_FAST_MS,
    );
  };
  return {
    onPointerDown: (e: ReactPointerEvent<HTMLButtonElement>) => {
      if (e.button !== 0) return;
      stop();
      if (fn.current(0)) run(1);
    },
    onPointerUp: stop,
    onPointerLeave: stop,
    onPointerCancel: stop,
    onContextMenu: (e: ReactMouseEvent) => e.preventDefault(),
    // pointer presses already stepped on pointerdown; keyboard clicks (Enter/Space) have detail 0
    onClick: (e: ReactMouseEvent) => {
      if (e.detail === 0) fn.current(0);
    },
    onBlur: stop,
  };
}

export function Stepper({
  label,
  value,
  min,
  max,
  step = 1,
  onChange,
  format,
  hint,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (v: number) => void;
  format?: (v: number) => string;
  hint?: string;
}) {
  const num = useNum();
  // the parent re-renders asynchronously: keep the latest value here so fast repeats don't skip
  const current = useRef(value);
  current.current = value;
  const move = (dir: 1 | -1) => (repeat: number) => {
    // long holds take bigger jumps (whole steps, so values stay on the step grid)
    const mult = repeat > 30 ? 10 : repeat > 15 ? 5 : 1;
    const next = Math.min(max, Math.max(min, current.current + dir * step * mult));
    if (next === current.current) return false;
    current.current = next;
    onChange(next);
    return next > min && next < max;
  };
  const dec = useHoldRepeat(move(-1));
  const inc = useHoldRepeat(move(1));
  const stepBtn = 'bg-surface border-hairline size-12 touch-none rounded-xl border text-text shadow-soft';
  return (
    <div className="border-hairline bg-surface-2 flex items-center justify-between gap-3 rounded-2xl border p-1.5 ps-4">
      <span className="flex min-w-0 flex-col">
        <span className="leading-6 font-semibold">{label}</span>
        {hint && <span className="text-muted text-xs leading-5">{hint}</span>}
      </span>
      <div className="flex shrink-0 items-center gap-1" dir="ltr">
        <Button
          variant="ghost"
          size="icon"
          className={stepBtn}
          aria-label={`${label} −`}
          disabled={value <= min}
          {...dec}
        >
          <IconMinus size={20} />
        </Button>
        <output
          className="tabular min-w-16 px-1 text-center text-lg font-black"
          aria-live="polite"
          data-testid="stepper-value"
          dir="auto"
        >
          {format ? format(value) : num(value)}
        </output>
        <Button
          variant="ghost"
          size="icon"
          className={stepBtn}
          aria-label={`${label} +`}
          disabled={value >= max}
          {...inc}
        >
          <IconPlus size={20} />
        </Button>
      </div>
    </div>
  );
}

export function Toggle({
  label,
  checked,
  onChange,
  hint,
}: {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  hint?: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="border-hairline bg-surface-2 pressable flex min-h-14 w-full items-center justify-between gap-3 rounded-2xl border px-4 py-2.5 text-start active:scale-[.99]"
    >
      <span className="flex min-w-0 flex-col">
        <span className="leading-6 font-semibold">{label}</span>
        {hint && <span className="text-muted text-xs leading-5">{hint}</span>}
      </span>
      <span
        className={cn(
          'relative h-7 w-12 shrink-0 rounded-full transition-colors duration-200',
          checked ? 'bg-accent' : 'bg-surface-3 ring-border ring-1 ring-inset',
        )}
      >
        <span
          className={cn(
            'absolute top-1 size-5 rounded-full bg-white shadow-[0_1px_3px_rgb(0_0_0/.35)] transition-[inset-inline-start] duration-200 ease-[var(--ease-out)]',
            checked ? 'start-6' : 'start-1',
          )}
        />
      </span>
    </button>
  );
}

/** multi-select chips; with `emptyMeansAll` (default) nothing selected = everything */
export function ChipSelect({
  label,
  hint,
  options,
  value,
  onChange,
  emptyMeansAll = true,
}: {
  label?: string;
  hint?: string;
  options: { value: string; label: string }[];
  value: string[];
  onChange: (v: string[]) => void;
  emptyMeansAll?: boolean;
}) {
  if (options.length === 0) return null;
  const on = (v: string) => value.includes(v) || (emptyMeansAll && value.length === 0);
  const toggle = (v: string) => {
    const current = emptyMeansAll && value.length === 0 ? options.map((o) => o.value) : value;
    const next = current.includes(v) ? current.filter((x) => x !== v) : [...current, v];
    if (next.length === 0 && emptyMeansAll) return;
    onChange(emptyMeansAll && next.length === options.length ? [] : next);
  };
  return (
    <div className="flex flex-col gap-1.5">
      {label && <span className="text-muted text-sm font-bold">{label}</span>}
      <div className="flex flex-wrap gap-2">
        {options.map((o) => (
          <Chip key={o.value} on={on(o.value)} onClick={() => toggle(o.value)}>
            {o.label}
          </Chip>
        ))}
      </div>
      {hint && <span className="text-muted text-xs leading-5">{hint}</span>}
    </div>
  );
}

/** a single toggle chip (aria-pressed) */
export function Chip({
  on,
  onClick,
  children,
  testId,
  className,
}: {
  on: boolean;
  onClick: () => void;
  children: ReactNode;
  testId?: string;
  className?: string;
}) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      data-testid={testId}
      className={cn(
        'pressable inline-flex h-12 items-center gap-1.5 rounded-full border px-4 text-sm font-bold',
        on ? 'border-accent bg-accent/15 text-text' : 'border-hairline bg-surface-2 text-muted',
        className,
      )}
    >
      {on && <IconCheck size={14} className="text-accent" />}
      {children}
    </button>
  );
}

export function Segmented<V extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label?: string;
  value: V;
  options: { value: V; label: string }[];
  onChange: (v: V) => void;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      {label && <span className="text-muted text-sm font-bold">{label}</span>}
      <div
        className="border-hairline bg-surface-2 flex gap-1 rounded-2xl border p-1"
        role="radiogroup"
        aria-label={label}
      >
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={o.value === value}
            onClick={() => onChange(o.value)}
            className={cn(
              'min-h-12 flex-1 rounded-xl px-2 text-sm font-bold transition-[background-color,color,box-shadow] duration-200',
              o.value === value ? 'bg-accent text-accent-ink shadow-soft' : 'text-muted hover:text-text',
            )}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ Timer (big circular)
export function Timer({
  endsAt,
  total,
  now,
  size = 180,
  onTick,
}: {
  endsAt: number | null;
  total: number;
  now: () => number;
  size?: number;
  /** called once per second during the last 10 seconds */
  onTick?: (secondsLeft: number) => void;
}) {
  const num = useNum();
  const [left, setLeft] = useState(() => (endsAt ? Math.max(0, endsAt - now()) : 0));
  const last = useRef<number | null>(null);
  useEffect(() => {
    if (!endsAt) return;
    const update = () => {
      const ms = Math.max(0, endsAt - now());
      setLeft(ms);
      const sec = Math.ceil(ms / 1000);
      if (sec <= 10 && sec !== last.current) {
        last.current = sec;
        onTick?.(sec);
      }
    };
    update();
    const id = setInterval(update, 200);
    return () => clearInterval(id);
  }, [endsAt, now, onTick]);
  const sec = Math.ceil(left / 1000);
  // a missing/zero total (older views) falls back to "full ring"
  const frac = total > 0 ? Math.min(1, left / (total * 1000)) : left > 0 ? 1 : 0;
  const stroke = Math.max(5, Math.round(size / 18));
  const r = size / 2 - stroke;
  const c = 2 * Math.PI * r;
  const urgent = sec <= 10;
  const mm = Math.floor(sec / 60);
  const ss = sec % 60;
  return (
    <div
      className="relative mx-auto grid shrink-0 place-items-center"
      style={{ width: size, height: size }}
      role="timer"
      aria-live="off"
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke="var(--surface-3)"
          strokeWidth={stroke}
          fill="none"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={urgent ? 'var(--danger)' : 'var(--accent)'}
          strokeWidth={stroke}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - frac)}
          style={{ transition: 'stroke-dashoffset 200ms linear, stroke 200ms' }}
        />
      </svg>
      <span
        // the last ten seconds beat once per second
        key={urgent && sec > 0 ? sec : 'calm'}
        data-testid="timer"
        className={cn(
          'ltr tabular absolute font-black',
          urgent && 'text-danger',
          urgent && sec > 0 && 'animate-tick',
        )}
        style={{ fontSize: size * 0.22 }}
      >
        {num(mm)}:{num(ss).padStart(2, num(0))}
      </span>
    </div>
  );
}

// ------------------------------------------------------------------ Hold to reveal (flip card)
export function HoldReveal({
  children,
  onSeen,
  label,
  className,
  compact,
}: {
  children: ReactNode;
  onSeen?: () => void;
  label?: string;
  className?: string;
  /** single-line variant for small spaces */
  compact?: boolean;
}) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const seen = useRef(false);
  const show = () => {
    setOpen(true);
    if (!seen.current) {
      seen.current = true;
      onSeen?.();
    }
  };
  const hide = () => setOpen(false);
  return (
    <div className={cn('relative h-80 w-full [perspective:1200px]', className)}>
      <m.button
        type="button"
        data-testid="hold-reveal"
        aria-label={label ?? t('common.holdToSee')}
        aria-pressed={open}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture?.(e.pointerId);
          show();
        }}
        onPointerUp={hide}
        onPointerCancel={hide}
        onPointerLeave={hide}
        onKeyDown={(e) => (e.key === ' ' || e.key === 'Enter') && show()}
        onKeyUp={hide}
        onBlur={hide}
        onContextMenu={(e) => e.preventDefault()}
        className="relative size-full touch-none [transform-style:preserve-3d]"
        animate={{ rotateY: open ? 180 : 0 }}
        transition={{ duration: 0.25, ease: EASE }}
      >
        <span
          className={cn(
            'border-accent/45 bg-surface absolute inset-0 flex flex-col items-center justify-center gap-3 overflow-hidden rounded-[var(--radius-card)] border-2 border-dashed [backface-visibility:hidden]',
            '[background-image:repeating-linear-gradient(135deg,color-mix(in_oklab,var(--accent)_7%,transparent)_0_12px,transparent_12px_24px)]',
          )}
        >
          {!compact && (
            <span className="bg-accent/15 text-accent grid size-20 place-items-center rounded-full text-4xl">
              👆
            </span>
          )}
          <span className={compact ? 'text-sm font-black' : 'text-lg font-black'}>
            {compact && '👆 '}
            {label ?? t('common.holdToSee')}
          </span>
          {!compact && <span className="text-muted text-sm">{t('common.releaseToHide')}</span>}
        </span>
        <span className="border-accent bg-surface-2 shadow-glow absolute inset-0 flex [transform:rotateY(180deg)] flex-col items-center justify-center gap-2 overflow-hidden rounded-[var(--radius-card)] border-2 p-4 [backface-visibility:hidden]">
          {open && children}
        </span>
      </m.button>
    </div>
  );
}

// ------------------------------------------------------------------ Pass & play hand-off
export function Handoff({ name, onReady, reason }: { name: string; onReady: () => void; reason?: string }) {
  const t = useT();
  return (
    <div className="animate-pop flex flex-1 flex-col items-center justify-center gap-6 py-10 text-center">
      <span className="text-muted text-sm font-bold">{t('pp.giveTo')}</span>
      <span className="ring-accent/40 shadow-glow rounded-full ring-4 ring-offset-4 ring-offset-[var(--bg)]">
        <Avatar name={name} size={112} />
      </span>
      <h2 className="text-4xl font-black" data-testid="handoff-name">
        {name}
      </h2>
      {reason && <p className="text-muted max-w-xs">{reason}</p>}
      <Button size="xl" block onClick={onReady} data-testid="handoff-ready">
        {t('pp.iAm', { name })}
      </Button>
    </div>
  );
}

// ------------------------------------------------------------------ Player picker (votes, targets)
export function PlayerPicker({
  players,
  value,
  onChange,
  disabled,
  badge,
}: {
  players: { id: string; name: string }[];
  value: string | null;
  onChange: (id: string) => void;
  disabled?: (id: string) => boolean;
  badge?: (id: string) => ReactNode;
}) {
  return (
    <div className="stagger grid grid-cols-1 gap-2" role="listbox">
      {players.map((p) => (
        <PlayerChip
          key={p.id}
          name={p.name}
          testId={`pick-${p.name}`}
          selected={value === p.id}
          muted={disabled?.(p.id)}
          onClick={disabled?.(p.id) ? undefined : () => onChange(p.id)}
          badges={badge?.(p.id)}
          trailing={
            value === p.id ? (
              <span className="bg-accent text-accent-ink grid size-6 place-items-center rounded-full">
                <IconCheck size={14} />
              </span>
            ) : undefined
          }
        />
      ))}
    </div>
  );
}

// ------------------------------------------------------------------ Confetti (end of round)
export function Confetti({ active }: { active: boolean }) {
  const [pieces] = useState(() =>
    Array.from({ length: 36 }, (_, i) => ({
      left: Math.random() * 100,
      dx: (Math.random() - 0.5) * 40,
      delay: Math.random() * 0.4,
      dur: 1.6 + Math.random() * 1.2,
      color: ['#ffcf5c', '#ff6fb5', '#a98bff', '#2ed3b7', '#ff9f43'][i % 5],
    })),
  );
  if (!active) return null;
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-40 overflow-hidden">
      {pieces.map((p, i) => (
        <span
          key={i}
          className="absolute top-0 block h-3 w-2 rounded-sm"
          style={{
            left: `${p.left}%`,
            background: p.color,
            animation: `pg-fall ${p.dur}s ${p.delay}s ease-in forwards`,
            ['--dx' as string]: `${p.dx}vw`,
          }}
        />
      ))}
    </div>
  );
}

export function BigWord({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn('text-center text-4xl leading-tight font-black break-words', className)}>
      {children}
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="text-muted py-8 text-center">{children}</p>;
}

// ------------------------------------------------------------------ motion helpers

/**
 * A number that counts to its new value (scores, the pot) and gives a small bump when it changes.
 * Instant under reduced motion.
 */
export function AnimatedNumber({ value, className }: { value: number; className?: string }) {
  const num = useNum();
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    const start = from.current;
    from.current = value;
    if (start === value) return;
    if (prefersReducedMotion() || Math.abs(value - start) < 2) return setShown(value);
    const t0 = performance.now();
    const dur = 420;
    let raf = 0;
    const step = (t: number) => {
      const p = Math.min(1, (t - t0) / dur);
      const eased = 1 - Math.pow(1 - p, 3);
      setShown(Math.round(start + (value - start) * eased));
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return (
    <span key={value} className={cn('tabular inline-block', className, 'animate-bump')}>
      {num(shown)}
    </span>
  );
}

/**
 * A horizontal bar that grows to `fraction` (0..1) from the inline start. Uses a transform (GPU), not
 * width, and grows in on mount; `delay` staggers bars in a list.
 */
export function Bar({
  fraction,
  className,
  delay = 0,
}: {
  fraction: number;
  className?: string;
  delay?: number;
}) {
  const rtl = typeof document !== 'undefined' && document.documentElement.dir === 'rtl';
  const f = Math.max(0, Math.min(1, fraction));
  return (
    <m.span
      className={cn('block h-full rounded-full', className)}
      style={{ transformOrigin: rtl ? 'right center' : 'left center' }}
      initial={{ transform: 'scaleX(0)' }}
      animate={{ transform: `scaleX(${f})` }}
      transition={{ duration: 0.5, ease: EASE, delay }}
    />
  );
}

/**
 * A short full-screen title card for a big moment ("night falls", "day 2"): fades in, holds, fades out.
 * Never blocks taps. Show a new one by changing `id`.
 */
export function PhaseBanner({ id, icon, title }: { id: string | null; icon: ReactNode; title: ReactNode }) {
  const [shown, setShown] = useState<string | null>(null);
  const first = useRef(true);
  useEffect(() => {
    // not on the first render (joining mid-game shouldn't greet you with a banner)
    if (first.current) {
      first.current = false;
      return;
    }
    if (!id) return;
    setShown(id);
    const t = setTimeout(() => setShown(null), 1250);
    return () => clearTimeout(t);
  }, [id]);
  return (
    <AnimatePresence>
      {shown && (
        <m.div
          key={shown}
          aria-hidden
          className="pointer-events-none fixed inset-0 z-40 grid place-items-center bg-[var(--scrim)]"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.2 } }}
          transition={{ duration: 0.22, ease: EASE }}
        >
          <m.div
            className="flex flex-col items-center gap-3 text-center"
            initial={{ transform: 'translateY(14px) scale(0.94)', opacity: 0 }}
            animate={{ transform: 'translateY(0px) scale(1)', opacity: 1 }}
            transition={{ duration: 0.34, ease: EASE }}
          >
            <span className="text-7xl drop-shadow-[0_8px_24px_rgb(0_0_0/.5)]">{icon}</span>
            <span className="text-3xl font-black text-white drop-shadow-[0_2px_8px_rgb(0_0_0/.6)]">
              {title}
            </span>
          </m.div>
        </m.div>
      )}
    </AnimatePresence>
  );
}
