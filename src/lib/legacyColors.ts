/**
 * Build step (see vite.config.ts): makes Tailwind's translucent colours work on browsers without
 * `color-mix()` — common on Android (Chrome < 111 when the Play Store can't update it, Samsung
 * Internet, older WebViews). Tailwind writes `bg-accent/15` as a solid `var(--accent)` fallback plus
 * `@supports (color: color-mix(...)) { color-mix(in oklab, var(--accent) 15%, transparent) }`, so those
 * phones got solid blocks of colour instead of soft tints. Our tokens also exist as "R G B" triplets
 * (--accent-rgb, see styles.css), so the mix becomes a plain `rgb(var(--accent-rgb) / 15%)`, and the
 * @supports guard around it is no longer needed.
 */
export const TRIPLET_TOKENS = [
  'bg',
  'bg-2',
  'surface',
  'surface-2',
  'surface-3',
  'border',
  'text',
  'muted',
  'brand',
  'brand-ink',
  'danger',
  'success',
  'accent',
  'accent-ink',
] as const;

const MIX = /color-mix\(\s*in\s+oklab\s*,\s*var\(--([\w-]+)\)\s+([\d.]+%)\s*,\s*transparent\s*\)/g;
const SUPPORTS = /@supports\s*\(\s*color\s*:\s*color-mix\(\s*in\s+lab\s*,\s*red\s*,\s*red\s*\)\s*\)\s*\{/g;

export function legacyColors(css: string): string {
  const known = new Set<string>(TRIPLET_TOKENS);
  const out = css.replace(MIX, (all, name: string, pct: string) =>
    known.has(name) ? `rgb(var(--${name}-rgb)/${pct})` : all,
  );
  // unwrap the @supports guards whose content no longer needs color-mix()
  let result = '';
  let i = 0;
  SUPPORTS.lastIndex = 0;
  for (let m = SUPPORTS.exec(out); m; m = SUPPORTS.exec(out)) {
    const open = m.index + m[0].length;
    let depth = 1;
    let j = open;
    while (j < out.length && depth > 0) {
      if (out[j] === '{') depth++;
      else if (out[j] === '}') depth--;
      j++;
    }
    if (depth !== 0) break; // malformed: leave the rest untouched
    const body = out.slice(open, j - 1);
    result += out.slice(i, m.index) + (body.includes('color-mix(') ? out.slice(m.index, j) : body);
    i = j;
    SUPPORTS.lastIndex = j;
  }
  return result + out.slice(i);
}
