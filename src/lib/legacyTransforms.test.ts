import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Tailwind v4 writes translate-x/-y, rotate-*, scale-* and rtl:-scale-x-100 with the individual
 * `translate` / `rotate` / `scale` CSS properties, which Android Chrome and WebViews before 104
 * ignore (icons didn't mirror in RTL, centred things slid off-centre). The UI uses arbitrary
 * `[transform:…]` classes or the `.flip-rtl` helper instead; this keeps it that way.
 */
const UTILITY = /(?:^|[\s'"`:])-?(?:translate-[xy]|rotate|scale(?:-[xy])?)-[\w[\]/.%-]+/;

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return files(path);
    return /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : [];
  });
}

describe('no individual-transform utilities', () => {
  it('every transform in the UI is a plain `transform`', () => {
    const offenders = files(join(__dirname, '..'))
      .flatMap((f) =>
        readFileSync(f, 'utf8')
          .split('\n')
          .map((line, i) => ({ f, i: i + 1, line }))
          .filter(({ line }) => /className|cn\(|cva\(|'[^']*\s/.test(line) && UTILITY.test(line)),
      )
      .map(({ f, i, line }) => `${f}:${i}: ${line.trim()}`);
    expect(offenders).toEqual([]);
  });
});
