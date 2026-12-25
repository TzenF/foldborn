import { describe, expect, it } from 'vitest';
import {
  FAMILIES,
  GROUNDS,
  NOTHING,
  THINGS,
  groundOf,
  symbolOf,
  thingOf,
} from '../src/elements.ts';
import { MAP_PLACES } from '../src/places.ts';

describe('elements', () => {
  it('each have a character of their own in their layer', () => {
    for (const ground of GROUNDS) expect(groundOf(symbolOf(ground))).toBe(ground);
    for (const thing of THINGS) expect(thingOf(symbolOf(thing))).toBe(thing);
    expect(thingOf(NOTHING)).toBeUndefined();
  });

  it('are each in one family, so that none is impossible to find', () => {
    expect(Object.values(FAMILIES).flat().sort()).toEqual([...GROUNDS, ...THINGS].sort());
  });

  it('are offered once by each place, starting with the ground of the place or one that suits it', () => {
    for (const { first, ground } of Object.values(MAP_PLACES)) {
      expect(new Set(first).size).toBe(first.length);
      expect(first).toContain(ground);
    }
  });
});
