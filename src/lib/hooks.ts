import { useEffect, useRef, useState, type RefObject } from 'react';

/** Re-renders every `ms` while `active`. */
export function useTicker(active: boolean, ms = 250): number {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!active) return;
    const id = setInterval(() => setN((x) => x + 1), ms);
    return () => clearInterval(id);
  }, [active, ms]);
  return n;
}

/** Screen Wake Lock while a game is running (silently ignored where unsupported). */
export function useWakeLock(active: boolean) {
  useEffect(() => {
    if (!active || typeof navigator === 'undefined' || !('wakeLock' in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    let cancelled = false;
    const acquire = async () => {
      try {
        lock = await navigator.wakeLock.request('screen');
        if (cancelled) void lock.release();
      } catch {
        /* denied */
      }
    };
    void acquire();
    const onVis = () => document.visibilityState === 'visible' && void acquire();
    document.addEventListener('visibilitychange', onVis);
    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVis);
      void lock?.release().catch(() => undefined);
    };
  }, [active]);
}

/**
 * Eases an element in whenever `key` changes (a game moving to its next phase), without remounting it
 * (inputs and local state survive). Web Animations API: composited, no React re-render. Softened to a
 * plain fade under reduced motion.
 */
export function useEnterOnChange(ref: RefObject<HTMLElement | null>, key: unknown) {
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const el = ref.current;
    if (!el?.animate) return;
    let reduce = false;
    try {
      reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    } catch {
      /* old browsers */
    }
    const frames = reduce
      ? [{ opacity: 0.6 }, { opacity: 1 }]
      : [
          { opacity: 0.35, transform: 'translateY(10px) scale(0.99)' },
          { opacity: 1, transform: 'none' },
        ];
    const anim = el.animate(frames, { duration: 260, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' });
    return () => anim.cancel();
  }, [ref, key]);
}

export function usePrevious<T>(value: T): T | undefined {
  const ref = useRef<T | undefined>(undefined);
  useEffect(() => {
    ref.current = value;
  });
  return ref.current;
}
