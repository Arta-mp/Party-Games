import { describe, expect, it } from 'vitest';
import { legacyColors } from './legacyColors';

describe('translucent colours without color-mix() (older Android browsers)', () => {
  it('turns token mixes into rgb() with alpha and drops the now-useless @supports guard', () => {
    const css =
      '.bg-accent\\/15{background-color:var(--accent)}@supports (color:color-mix(in lab,red,red)){.bg-accent\\/15{background-color:color-mix(in oklab,var(--accent) 15%,transparent)}}.x{color:red}';
    expect(legacyColors(css)).toBe(
      '.bg-accent\\/15{background-color:var(--accent)}.bg-accent\\/15{background-color:rgb(var(--accent-rgb)/15%)}.x{color:red}',
    );
  });

  it('keeps the guard when something inside still needs color-mix()', () => {
    const css =
      '@supports (color:color-mix(in lab,red,red)){.a{color:color-mix(in oklab,var(--color-black) 10%,transparent)}}';
    expect(legacyColors(css)).toBe(css);
  });

  it('handles spaced (unminified) output and leaves unknown variables alone', () => {
    expect(legacyColors('a{b:color-mix(in oklab, var(--surface-2) 60%, transparent)}')).toBe(
      'a{b:rgb(var(--surface-2-rgb)/60%)}',
    );
    expect(legacyColors('a{b:color-mix(in oklab, var(--other) 60%, transparent)}')).toBe(
      'a{b:color-mix(in oklab, var(--other) 60%, transparent)}',
    );
  });
});
