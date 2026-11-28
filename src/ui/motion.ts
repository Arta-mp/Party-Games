/**
 * Shared motion tokens (mirrors the CSS custom properties in styles.css). One rhythm for the whole app:
 * UI enters/exits with a strong ease-out under 300 ms; things that move across the screen use
 * ease-in-out; playful game moments may use a gentle spring. Exits run at ~70% of the entry time.
 */
export const EASE_OUT = [0.23, 1, 0.32, 1] as const;
export const EASE_IN_OUT = [0.77, 0, 0.175, 1] as const;
/** gentle, Apple-style spring for playful moments (cards landing, score bumps) */
export const SPRING = { type: 'spring', duration: 0.45, bounce: 0.2 } as const;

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
