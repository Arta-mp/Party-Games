/**
 * Shared motion tokens (mirrors the CSS custom properties in styles.css). One rhythm for the whole app:
 * UI enters/exits with a strong ease-out under 300 ms; things that move across the screen use
 * ease-in-out; playful game moments may use a gentle spring. Exits run at ~70% of the entry time.
 */
export const EASE_OUT = [0.22, 1, 0.36, 1] as const;
export const EASE_IN_OUT = [0.77, 0, 0.175, 1] as const;
/** Apple's default: a critically damped spring (no overshoot; bounce only after a flick or throw) */
export const SPRING = { type: 'spring', duration: 0.4, bounce: 0 } as const;

export const DUR = {
  press: 0.16,
  fast: 0.2,
  base: 0.26,
  slow: 0.42,
} as const;

export function prefersReducedMotion(): boolean {
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}
