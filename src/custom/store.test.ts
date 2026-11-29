import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { validItems } from './store';

describe('saved custom content', () => {
  it('one invalid saved item does not wipe out the valid ones', () => {
    const schema = z.object({ id: z.string(), n: z.number() });
    expect(
      validItems(schema, [
        { id: 'a', n: 1 },
        { id: 'b', n: 'broken' },
        { id: 'c', n: 3 },
      ]),
    ).toEqual([
      { id: 'a', n: 1 },
      { id: 'c', n: 3 },
    ]);
    expect(validItems(schema, undefined)).toEqual([]);
    expect(validItems(schema, 'garbage')).toEqual([]);
  });
});
