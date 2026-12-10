import { cva, type VariantProps } from 'class-variance-authority';
import { AnimatePresence, m, useReducedMotion } from 'motion/react';
import { roleIcon } from './roleIcons';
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
import { createPortal } from 'react-dom';
import { avatarColor, initials } from '@/core/identity/identity';
import { useNum, useT } from '@/i18n';
import { cn } from './cn';
import {
  IconAlert,
  IconBack,
  IconBan,
  IconCheck,
  IconClock,
  IconClose,
  IconEye,
  IconInfo,
  IconMinus,
  IconPlus,
} from './icons';
import { EASE_OUT, prefersReducedMotion } from './motion';

/** shared motion curve (see ./motion.ts; exits run at ~70% of the entry time) */
const EASE = EASE_OUT;

// ------------------------------------------------------------------ Button
export const buttonVariants = cva(
  'relative inline-flex select-none items-center justify-center gap-2 rounded-[14px] font-semibold transition-[background-color,color,opacity] duration-200 ease-[var(--ease-out)] active:opacity-60 active:duration-0 disabled:pointer-events-none disabled:opacity-40',
  {
    variants: {
      variant: {
        // UIKit .borderedProminent: the screen's tint, filled
        primary: 'bg-brand text-brand-ink',
        // UIKit .bordered: gray system fill with a tinted label
        secondary: 'bg-fill text-brand',
        // UIKit .plain: just the tinted label
        ghost: 'text-brand hover:bg-fill',
        outline: 'border border-brand/50 text-brand',
        danger: 'bg-danger text-white',
        success: 'bg-success text-white',
      },
      size: {
        sm: 'h-12 px-4 text-[15px]',
        md: 'h-12 px-5 text-[17px]',
        lg: 'h-13 px-6 text-[17px]',
        xl: 'h-14 px-6 text-[17px]',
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
  primary: 'text-brand-ink',
  secondary: 'text-brand',
  ghost: 'text-brand',
  outline: 'text-brand',
  danger: 'text-white',
  success: 'text-white',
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
        loading && 'pointer-events-none text-transparent [&>*:not([data-spinner])]:opacity-0',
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
          <span className="btn-spinner size-5 rounded-full border-2 border-current border-t-transparent" />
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
      <Icon size={20} />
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
        'keycap tabular text-muted inline-flex h-6 items-center gap-1 px-2.5 text-xs font-medium whitespace-nowrap',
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
    // each tint is layered over the solid surface, so a notice stays readable over the translucent
    // footer bar (page text used to show through a see-through tint)
    info: 'border-transparent bg-surface',
    warn: 'border-brand/40 [background:linear-gradient(rgb(var(--brand-rgb)/.12),rgb(var(--brand-rgb)/.12)),var(--surface)]',
    danger:
      'border-danger/40 [background:linear-gradient(rgb(var(--danger-rgb)/.12),rgb(var(--danger-rgb)/.12)),var(--surface)]',
    success:
      'border-success/40 [background:linear-gradient(rgb(var(--success-rgb)/.12),rgb(var(--success-rgb)/.12)),var(--surface)]',
  };
  const icons = { info: IconInfo, warn: IconAlert, danger: IconBan, success: IconCheck };
  const iconTone = {
    info: 'text-muted',
    warn: 'text-brand',
    danger: 'text-danger',
    success: 'text-success',
  };
  const Icon = icons[tone];
  return (
    <div
      className={cn('flex items-start gap-3 rounded-xl border px-4 py-3 text-sm leading-7', tones[tone])}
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
        'inline-grid shrink-0 place-items-center rounded-full font-semibold text-black/75 shadow-[inset_0_-1px_0_rgb(0_0_0/.12)]',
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
        'surface flex min-h-14 w-full items-center gap-3 rounded-[var(--radius-card)] px-3 py-2 text-start [--sep-inset:64px]',
        onClick && 'pressable hover:bg-surface-2',
        muted && 'opacity-45',
        selected && 'bg-brand/12',
        className,
      )}
    >
      <Avatar name={name} />
      <span className="min-w-0 flex-1 truncate text-[17px]">{name}</span>
      {badges}
      {trailing}
    </Comp>
  );
}

/** "has voted / still thinking" mark at the end of a player row */
export function VoteMark({ done }: { done: boolean }) {
  return done ? (
    <IconCheck size={18} className="text-success" />
  ) : (
    <IconClock size={18} className="text-muted" />
  );
}

/**
 * A role, drawn as a small playing card: the role's icon large in the middle and small in the corner,
 * in the tone of its side (a custom role without an icon shows its first letter). The opposing side
 * (`danger`: the spy, the mafia) gets a red-tinted card with a filled icon so it reads at a glance.
 */
export function RoleMark({
  name,
  role,
  tone = 'accent',
  size = 'lg',
  className,
}: {
  name: string;
  /** the role's id, for its icon */
  role?: string | null;
  tone?: 'accent' | 'danger' | 'success' | 'muted';
  size?: 'sm' | 'lg';
  className?: string;
}) {
  const letter = [...(name.trim() || '?')][0];
  const Icon = roleIcon(role);
  const ink = { accent: 'text-accent', danger: 'text-danger', success: 'text-success', muted: 'text-muted' }[
    tone
  ];
  const red = tone === 'danger';
  const lg = size === 'lg';
  return (
    <span
      aria-hidden
      data-role={role ?? undefined}
      className={cn(
        'relative inline-grid shrink-0 place-items-center border shadow-[var(--highlight),var(--shadow-sm)]',
        red
          ? 'border-danger [background:linear-gradient(rgb(var(--danger-rgb)/.34),rgb(var(--danger-rgb)/.16)),var(--surface-2)]'
          : 'border-hairline bg-surface-2',
        lg ? 'h-24 w-17 rounded-xl text-4xl' : 'h-10 w-7 rounded-md text-base',
        ink,
        className,
      )}
    >
      {lg && (
        <span className="absolute start-1.5 top-1.5 text-xs font-semibold">
          {Icon ? <Icon size={13} weight={red ? 'fill' : 'bold'} /> : letter}
        </span>
      )}
      {Icon ? (
        <Icon size={lg ? 44 : 18} weight={red ? 'fill' : 'duotone'} />
      ) : (
        <span className="font-display">{letter}</span>
      )}
    </span>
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
        'inline-block size-2.5 shrink-0 rounded-full',
        tone === 'ok' && 'bg-success',
        tone === 'wait' && 'bg-brand',
        tone === 'off' && 'bg-muted/50',
      )}
    />
  );
}

// ------------------------------------------------------------------ Screen layout
/**
 * A screen with an iOS navigation bar: translucent material, the back chevron in the tint colour at the
 * leading edge, the title centred, actions at the trailing edge. `large` puts the title in the content
 * as an iOS Large Title (top-level screens), leaving the bar for actions only.
 */
export function Screen({
  title,
  onBack,
  family,
  children,
  footer,
  headerEnd,
  className,
  large,
}: {
  title?: ReactNode;
  onBack?: () => void;
  family?: string;
  children: ReactNode;
  footer?: ReactNode;
  headerEnd?: ReactNode;
  className?: string;
  large?: boolean;
}) {
  const t = useT();
  return (
    <div data-family={family} className="app-backdrop min-h-dvh">
      <div className="mx-auto flex min-h-dvh w-full max-w-lg flex-col">
        {(title || onBack || headerEnd) && (
          <header className="safe-top material sticky top-0 z-20 shadow-[0_0.5px_0_var(--hairline)]">
            <div className="relative flex h-13 items-center gap-1 px-2">
              {onBack && (
                <button
                  type="button"
                  onClick={onBack}
                  aria-label={t('common.back')}
                  title={t('common.back')}
                  className="text-brand flex h-12 min-w-12 items-center justify-center rounded-xl active:opacity-50"
                >
                  <IconBack size={26} />
                </button>
              )}
              <h1
                className={cn(
                  'pointer-events-none absolute inset-x-16 truncate text-center text-[17px] font-semibold',
                  large && 'sr-only',
                )}
              >
                {title}
              </h1>
              {headerEnd && <div className="ms-auto flex items-center gap-1">{headerEnd}</div>}
            </div>
          </header>
        )}
        <main className={cn('animate-page flex flex-1 flex-col gap-4 px-4 pt-3 pb-6', className)}>
          {large && title && (
            <div aria-hidden className="font-display text-[34px] leading-[1.25]">
              {title}
            </div>
          )}
          {children}
        </main>
        {footer && (
          <footer className="safe-bottom material sticky bottom-0 z-20 flex flex-col gap-2 px-4 pt-3 shadow-[0_-0.5px_0_var(--hairline)]">
            {footer}
          </footer>
        )}
      </div>
    </div>
  );
}

/** an iOS inset grouped list: children are rows, divided by inset hairlines */
export function Group({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('ios-group flex flex-col', className)}>{children}</div>;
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
    <div className={cn('mt-3 -mb-2 flex items-center gap-2 ps-4', className)}>
      <h2 className="text-muted flex min-w-0 flex-1 items-center gap-2 text-[13px]">{children}</h2>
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
  icon?: ComponentType<{ size?: number; className?: string; weight?: 'fill' | 'bold' }>;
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
        // the Settings-app icon: a white glyph on a small tinted rounded square
        <span
          className={cn(
            'grid size-[30px] shrink-0 place-items-center rounded-[8px] text-white',
            danger ? 'bg-danger' : 'bg-brand text-brand-ink',
          )}
        >
          <Icon size={18} weight="fill" />
        </span>
      )}
      <span className="flex min-w-0 flex-1 flex-col">
        <span className={cn('text-[17px]', danger && 'text-danger')}>{label}</span>
        {hint && <span className="text-muted text-[13px] leading-5">{hint}</span>}
      </span>
      {trailing}
    </>
  );
  const cls = cn(
    'surface pressable flex min-h-13 w-full items-center gap-3 rounded-[var(--radius-card)] px-4 py-2 text-start',
    Icon && '[--sep-inset:58px]',
  );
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
  if (typeof document === 'undefined') return null;
  // portalled to <body>: inside the animated screen a fixed layer sits in the screen's own stacking
  // context, under its sticky bar and footer (the picker sheet slid underneath the start button)
  return createPortal(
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
            className="bg-bg-2 shadow-lift relative flex max-h-[90dvh] w-full max-w-lg flex-col rounded-t-[20px]"
            // a critically damped spring (no bounce: it opened from a tap, not a flick)
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%', transition: { type: 'spring', bounce: 0, duration: 0.3 } }}
            transition={{ type: 'spring', bounce: 0, duration: 0.4 }}
          >
            <div className="bg-fill-strong mx-auto mt-1.5 h-[5px] w-9 shrink-0 rounded-full" aria-hidden />
            <div className="relative flex h-12 shrink-0 items-center px-3">
              {title && (
                <h2 id={id} className="absolute inset-x-14 truncate text-center text-[17px] font-semibold">
                  {title}
                </h2>
              )}
              <button
                type="button"
                onClick={onClose}
                aria-label={t('common.close')}
                title={t('common.close')}
                className="ms-auto grid size-12 place-items-center active:opacity-50"
              >
                <span className="bg-fill text-muted grid size-[30px] place-items-center rounded-full">
                  <IconClose size={16} />
                </span>
              </button>
            </div>
            <div
              className={cn('flex flex-col gap-3 overflow-y-auto px-4 pt-1', footer ? 'pb-3' : 'safe-bottom')}
            >
              {children}
            </div>
            {footer && (
              <div className="safe-bottom flex shrink-0 flex-col gap-2 px-4 pt-3 shadow-[0_-0.5px_0_var(--hairline)]">
                {footer}
              </div>
            )}
          </m.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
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
      {label && <span className="text-muted ps-4 text-[13px]">{label}</span>}
      <input
        ref={ref}
        id={fid}
        className={cn(
          'bg-surface placeholder:text-muted focus:border-brand h-13 w-full min-w-0 rounded-[var(--radius-card)] border border-transparent px-4 text-[17px] transition-colors duration-150 outline-none disabled:opacity-50',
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
  const stepBtn = 'bg-fill text-brand size-12 touch-none rounded-full';
  return (
    <div className="bg-surface flex min-h-14 items-center justify-between gap-3 rounded-[var(--radius-card)] p-1 ps-4">
      <span className="flex min-w-0 flex-col">
        <span className="leading-6 font-medium">{label}</span>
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
          className="tabular min-w-16 px-1 text-center text-lg font-semibold"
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
      className="bg-surface flex min-h-13 w-full items-center justify-between gap-3 rounded-[var(--radius-card)] px-4 py-2 text-start"
    >
      <span className="flex min-w-0 flex-col">
        <span className="leading-6 font-medium">{label}</span>
        {hint && <span className="text-muted text-xs leading-5">{hint}</span>}
      </span>
      {/* UISwitch: 51×31, green when on, a white knob with a soft shadow */}
      <span
        className={cn(
          'relative h-[31px] w-[51px] shrink-0 rounded-full transition-colors duration-200',
          checked ? 'bg-success' : 'bg-fill-strong',
        )}
      >
        <span
          className={cn(
            'absolute top-[2px] size-[27px] rounded-full bg-white shadow-[0_3px_8px_rgb(0_0_0/.15),0_3px_1px_rgb(0_0_0/.06)] transition-[inset-inline-start] duration-200 ease-[var(--ease-out)]',
            checked ? 'start-[22px]' : 'start-[2px]',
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
      {label && <span className="text-muted ps-4 text-[13px]">{label}</span>}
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
        'pressable inline-flex h-12 items-center gap-2 rounded-full px-4 text-[15px] font-medium',
        on ? 'bg-brand text-brand-ink' : 'bg-fill text-text',
        className,
      )}
    >
      {on && <IconCheck size={14} />}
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
      {label && <span className="text-muted ps-4 text-[13px]">{label}</span>}
      <div
        className="bg-fill relative grid rounded-[11px] p-0.5"
        style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}
        role="radiogroup"
        aria-label={label}
      >
        {/* one thumb that slides between segments, instead of each segment repainting its own fill */}
        <span
          aria-hidden
          className="seg-on seg-thumb pointer-events-none absolute inset-y-0.5 start-0.5 rounded-[9px]"
          style={{
            width: `calc((100% - 4px) / ${options.length})`,
            ['--seg-i' as string]: Math.max(
              0,
              options.findIndex((o) => o.value === value),
            ),
          }}
        />
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={o.value === value}
            onClick={() => onChange(o.value)}
            className={cn(
              'relative min-h-11 min-w-0 truncate rounded-[9px] px-1.5 whitespace-nowrap transition-colors duration-150',
              options.length > 3 ? 'text-[13px]' : 'text-[15px]',
              o.value === value ? 'text-text font-semibold' : 'text-text',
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
      <svg width={size} height={size} className="[transform:rotate(-90deg)]">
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
          'ltr tabular absolute font-medium',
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
            'carpet-field border-hairline absolute inset-0 flex flex-col items-center justify-center gap-3 overflow-hidden rounded-[var(--radius-card)] border [-webkit-backface-visibility:hidden] [backface-visibility:hidden]',
          )}
          // Safari ignores backface-visibility here: swap the sides when the card is edge-on
          style={{ opacity: open ? 0 : 1, transition: 'opacity 0s linear 125ms' }}
        >
          {!compact && (
            <span className="border-accent/30 text-accent grid size-16 place-items-center rounded-full border">
              <IconEye size={28} />
            </span>
          )}
          <span className={cn('flex items-center gap-2 font-semibold', compact ? 'text-sm' : 'text-lg')}>
            {compact && <IconEye size={18} className="text-accent" />}
            {label ?? t('common.holdToSee')}
          </span>
          {!compact && <span className="text-muted text-sm">{t('common.releaseToHide')}</span>}
        </span>
        <span
          className="border-hairline bg-surface-2 absolute inset-0 flex [transform:rotateY(180deg)] flex-col items-center justify-center-safe gap-2 overflow-hidden rounded-[var(--radius-card)] border p-4 [-webkit-backface-visibility:hidden] [backface-visibility:hidden]"
          style={{ opacity: open ? 1 : 0, transition: 'opacity 0s linear 125ms' }}
        >
          {open && children}
        </span>
      </m.button>
    </div>
  );
}

// ------------------------------------------------------------------ Pass & play hand-off
/**
 * The phone changes hands: the moment every pass & play turn goes through, so it gets the app's one
 * authored entrance. The avatar arrives on a soft spring, a single ring goes out from it (it's your
 * turn), then the name and the button follow a beat apart. Re-keyed per player, so each hand-off plays.
 */
export function Handoff({ name, onReady, reason }: { name: string; onReady: () => void; reason?: string }) {
  const t = useT();
  return (
    <div key={name} className="flex flex-1 flex-col items-center justify-center gap-6 py-10 text-center">
      <span className="handoff-lead text-muted text-sm">{t('pp.giveTo')}</span>
      <span className="relative grid place-items-center">
        <span aria-hidden className="handoff-ring absolute inset-0 rounded-full" />
        <span className="handoff-avatar ring-brand/50 rounded-full ring-2 ring-offset-4 ring-offset-[var(--bg)]">
          <Avatar name={name} size={112} />
        </span>
      </span>
      <h2 className="handoff-name font-display text-4xl" data-testid="handoff-name">
        {name}
      </h2>
      {reason && <p className="text-muted max-w-xs">{reason}</p>}
      <div className="handoff-action w-full">
        <Button size="xl" block onClick={onReady} data-testid="handoff-ready">
          {t('pp.iAm', { name })}
        </Button>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ disclosure + list motion
/** content that opens and closes in place: height and opacity, quicker out than in */
export function Collapse({
  open,
  children,
  className,
}: {
  open: boolean;
  children: ReactNode;
  className?: string;
}) {
  // reduced motion: it simply appears (an opacity fade here flickered at its end in Safari)
  const reduce = useReducedMotion();
  if (reduce) return open ? <div className={className}>{children}</div> : null;
  return (
    <AnimatePresence initial={false}>
      {open && (
        <m.div
          key="collapse"
          className={cn('overflow-hidden', className)}
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: 'auto', opacity: 1 }}
          exit={{ height: 0, opacity: 0, transition: { duration: 0.2, ease: EASE } }}
          transition={{ duration: 0.3, ease: EASE }}
        >
          {children}
        </m.div>
      )}
    </AnimatePresence>
  );
}

/**
 * A row of a list that can grow or shrink (players joining, added, removed): it opens into place and
 * folds away, so the rows around it move instead of jumping. Use inside <AnimatePresence initial={false}>.
 */
export function ListItem({ children, className }: { children: ReactNode; className?: string }) {
  const reduce = useReducedMotion();
  if (reduce) return <div className={cn('ios-item', className)}>{children}</div>;
  return (
    <m.div
      className={cn('ios-item overflow-hidden', className)}
      initial={{ height: 0, opacity: 0 }}
      animate={{ height: 'auto', opacity: 1 }}
      exit={{ height: 0, opacity: 0, transition: { duration: 0.2, ease: EASE } }}
      transition={{ duration: 0.28, ease: EASE }}
    >
      {children}
    </m.div>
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
    <div className="ios-group stagger flex flex-col" role="listbox">
      {players.map((p) => (
        <PlayerChip
          key={p.id}
          name={p.name}
          testId={`pick-${p.name}`}
          selected={value === p.id}
          muted={disabled?.(p.id)}
          onClick={disabled?.(p.id) ? undefined : () => onChange(p.id)}
          badges={badge?.(p.id)}
          trailing={value === p.id ? <IconCheck size={20} className="text-brand" /> : undefined}
        />
      ))}
    </div>
  );
}

// ------------------------------------------------------------------ Confetti (end of round)
/**
 * A short burst of confetti over the whole screen. Rendered into <body> through a portal: inside an
 * animated (transformed) screen a `position: fixed` layer is positioned against that ancestor instead
 * of the viewport, and on iPhone the pieces landed in the middle of the page and stayed there on top of
 * the content. Each piece also fades out as it falls, and the layer removes itself when they're done.
 */
export function Confetti({ active }: { active: boolean }) {
  const [pieces] = useState(() =>
    Array.from({ length: 36 }, (_, i) => ({
      left: Math.random() * 100,
      dx: (Math.random() - 0.5) * 40,
      delay: Math.random() * 0.4,
      dur: 1.6 + Math.random() * 1.2,
      color: ['#ffd60a', '#ff375f', '#0a84ff', '#30d158', '#ff9f0a'][i % 5],
    })),
  );
  const [done, setDone] = useState(false);
  useEffect(() => {
    if (!active) return;
    setDone(false);
    const id = setTimeout(() => setDone(true), 3400);
    return () => clearTimeout(id);
  }, [active]);
  if (!active || done || prefersReducedMotion() || typeof document === 'undefined') return null;
  return createPortal(
    <div aria-hidden className="pointer-events-none fixed inset-0 z-40 overflow-hidden">
      {pieces.map((p, i) => (
        <span
          key={i}
          className="absolute top-0 block h-3 w-2 rounded-sm"
          style={{
            left: `${p.left}%`,
            background: p.color,
            animation: `pg-fall ${p.dur}s ${p.delay}s ease-in both`,
            ['--dx' as string]: `${p.dx}vw`,
          }}
        />
      ))}
    </div>,
    document.body,
  );
}

export function BigWord({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('font-display text-center text-4xl break-words', className)}>{children}</div>;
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
  // the number currently on screen: a new value mid-count continues from here (counting from the old
  // target made it jump backwards, e.g. a pot at 40 of 0→100 jumping to 100 before counting to 160)
  const onScreen = useRef(value);
  useEffect(() => {
    const start = onScreen.current;
    if (start === value) return;
    if (prefersReducedMotion() || Math.abs(value - start) < 2) {
      onScreen.current = value;
      return setShown(value);
    }
    const t0 = performance.now();
    const dur = 420;
    let raf = 0;
    const step = (t: number) => {
      const p = Math.min(1, (t - t0) / dur);
      const eased = 1 - Math.pow(1 - p, 3);
      const v = Math.round(start + (value - start) * eased);
      onScreen.current = v;
      setShown(v);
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
  if (typeof document === 'undefined') return null;
  return createPortal(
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
            <span className="text-white">{icon}</span>
            <span className="font-display text-4xl text-white">{title}</span>
          </m.div>
        </m.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
