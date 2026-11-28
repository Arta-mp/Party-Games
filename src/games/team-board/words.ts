import type { Rng } from '@/core/engine/rng';
import { itemsOf } from '@/content/builtin';
import type { PackSelection } from '@/content/schema';

/**
 * 25 distinct board words from the selected packs. A small custom pack is topped up with built-in
 * words so the board (and its 25-cell key) is always complete.
 */
export function boardWords(sel: PackSelection, rng: Rng, n = 25): string[] {
  const own = [...new Set(itemsOf('words', sel).map((w) => w.word))];
  if (own.length >= n) return rng.sample(own, n);
  const extra = [...new Set(itemsOf('words', undefined).map((w) => w.word))].filter((w) => !own.includes(w));
  return rng.shuffle([...own, ...rng.sample(extra, n - own.length)]);
}
