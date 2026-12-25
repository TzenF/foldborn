import { describe, expect, it } from 'vitest';
import {
  NO_COINS,
  addCoins,
  canSpend,
  hasCoins,
  itemOf,
  opposite,
  pay,
  shareOut,
  takeBack,
} from '../src/loot.ts';
import { EMPTY_SHEET, MAX_COINS } from '../src/sheet.ts';

describe('the purse of the group', () => {
  it('shares each metal equally and keeps what is left', () => {
    const { each, left } = shareOut({ ...NO_COINS, gp: 130, sp: 45, cp: 8 }, 3);
    expect(each).toEqual({ ...NO_COINS, gp: 43, sp: 15, cp: 2 });
    expect(left).toEqual({ ...NO_COINS, gp: 1, cp: 2 });
  });

  it('shares nothing between nobody, nor less coins than people', () => {
    expect(shareOut({ ...NO_COINS, gp: 130 }, 0)).toEqual({
      each: NO_COINS,
      left: { ...NO_COINS, gp: 130 },
    });
    expect(hasCoins(shareOut({ ...NO_COINS, gp: 2 }, 3).each)).toBe(false);
  });

  it('never goes under zero, nor over what a sheet can hold', () => {
    const some = { ...NO_COINS, gp: 5 };
    expect(addCoins(some, { ...NO_COINS, gp: -9 }).gp).toBe(0);
    expect(addCoins(some, { ...NO_COINS, gp: MAX_COINS }).gp).toBe(MAX_COINS);
    expect(canSpend(some, { ...NO_COINS, gp: 5 })).toBe(true);
    expect(canSpend(some, { ...NO_COINS, sp: 1 })).toBe(false);
  });

  it('pays on a sheet, and only takes back what is still there', () => {
    const received = { ...NO_COINS, gp: 43 };
    const { sheet } = pay({ ...EMPTY_SHEET, coins: { ...EMPTY_SHEET.coins, sp: 7 } }, received);
    expect(sheet.coins).toEqual({ pp: null, gp: 43, ep: null, sp: 7, cp: null });
    const spent = { ...sheet, coins: { ...sheet.coins, gp: 40 } };
    const { moved, sheet: after } = pay(spent, opposite(received));
    expect(moved.gp).toBe(-40);
    expect(after.coins.gp).toBe(0);
  });
});

describe('something found', () => {
  it('becomes a line of a sheet, with what it hides', () => {
    expect(itemOf({ name: 'Ring', hides: 'It calls the drowned.' })).toMatchObject({
      name: 'Ring',
      quantity: 1,
      hides: 'It calls the drowned.',
      secret: false,
    });
    expect(itemOf({ name: '3 potions', hides: '' }).quantity).toBeNull();
  });

  it('comes back from a sheet once, and only if it is still there', () => {
    const rope = itemOf({ name: 'Rope', hides: '' });
    const sheet = { ...EMPTY_SHEET, items: [rope, itemOf({ name: 'Ring', hides: '' }), rope] };
    expect(takeBack(sheet, { name: 'Rope' }).items.map(({ name }) => name)).toEqual([
      'Rope',
      'Ring',
    ]);
    expect(takeBack(sheet, { name: 'Lamp' }).items).toHaveLength(3);
  });
});
