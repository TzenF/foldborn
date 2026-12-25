import { describe, expect, it } from 'vitest';
import { DRAWN, READY, WORLDS, compose, partsOf } from '../src/worlds.ts';

describe('the landscapes', () => {
  it('are ten drawn ones, ten ready-made ones, and every other combination', () => {
    expect(DRAWN).toHaveLength(10);
    expect(new Set(Object.values(READY)).size).toBe(10);
    expect(new Set(WORLDS).size).toBe(410);
    expect(WORLDS).toEqual(expect.arrayContaining(Object.values(READY)));
  });

  it('tell what they are made of', () => {
    expect(partsOf('desert')).toBeNull();
    const parts = partsOf(READY.sandPalace)!;
    expect(parts).toEqual({ place: 'desert', building: 'palace', light: 'dusk' });
    expect(compose(parts)).toBe(READY.sandPalace);
  });
});
