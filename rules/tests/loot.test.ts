import { describe, expect, it } from 'vitest';
import {
  NO_COINS,
  addCoins,
  areAlike,
  canSpend,
  hasCoins,
  heldIn,
  itemOf,
  lineOf,
  opposite,
  pay,
  readFound,
  recount,
  shareOut,
} from '../src/loot.ts';
import { EMPTY_SHEET, MAX_COINS, MAX_QUANTITY, NEW_LINES } from '../src/sheet.ts';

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
  it('says how many there are when it begins with a number', () => {
    expect(readFound(' 3 potions ')).toEqual({ name: 'potions', quantity: 3 });
    expect(readFound('20 x arrows')).toEqual({ name: 'arrows', quantity: 20 });
    for (const name of ['Ring', '+1 sword', '2nd key', '0 lamp', '12', 'Rope of 15 m'])
      expect(readFound(name)).toEqual({ name, quantity: 1 });
  });

  it('becomes a line of a sheet, with what it hides', () => {
    expect(itemOf({ id: 'ring', name: 'Ring', hides: 'It calls the drowned.' }, 2)).toMatchObject({
      name: 'Ring',
      quantity: 2,
      hides: 'It calls the drowned.',
      secret: false,
      lootId: 'ring',
    });
  });

  it('is found again on a sheet, even under another name', () => {
    const rope = itemOf({ id: 'rope', name: 'Rope', hides: '' }, 1);
    const own = { ...NEW_LINES.items, name: 'Lamp' };
    const sheet = { ...EMPTY_SHEET, items: [own, { ...rope, name: 'Long rope' }, own] };
    expect(lineOf(sheet, { id: 'rope', name: 'Rope' })).toBe(1);
    // A line written before it said where it comes from.
    expect(lineOf(sheet, { id: 'lamp', name: 'Lamp' })).toBe(2);
    expect(lineOf(sheet, { id: 'axe', name: 'Axe' })).toBe(-1);
  });

  it('is counted on the sheet, and leaves it when there is none left', () => {
    const old = { ...NEW_LINES.items, name: '3 potions', quantity: null, weight: 0.5 };
    const sheet = { ...EMPTY_SHEET, items: [NEW_LINES.items, old] };
    expect(heldIn(old)).toEqual({ name: 'potions', hides: '', quantity: 3, truth: null });
    expect(recount(sheet, 1, 'potions', 2).items[1]).toEqual({
      ...old,
      name: 'potions',
      quantity: 2,
      lootId: 'potions',
    });
    expect(recount(sheet, 1, 'potions', 0).items).toEqual([NEW_LINES.items]);
  });

  it('is only counted with the same thing, and never beyond the limit', () => {
    const potion = { name: 'Potion', hides: '', quantity: 1, truth: null };
    expect(areAlike(potion, { ...potion, quantity: 4 })).toBe(true);
    expect(areAlike(potion, { ...potion, hides: 'Poison' })).toBe(false);
    expect(areAlike(potion, { ...potion, quantity: MAX_QUANTITY })).toBe(false);
  });
});
