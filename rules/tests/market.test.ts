import { describe, expect, it } from 'vitest';
import type { Creature } from '../src/campaign.ts';
import { type Loot, NO_COINS } from '../src/loot.ts';
import {
  type Hands,
  MAX_PRICE,
  type Shop,
  type Trade,
  type Ware,
  buy,
  coinsOf,
  coinsOn,
  halfPrice,
  payment,
  readPrice,
  seenShop,
  sell,
  totalOf,
  undoBuy,
  undoSell,
} from '../src/market.ts';
import { EMPTY_SHEET, MAX_LINES, NEW_LINES, type Sheet } from '../src/sheet.ts';
import type { Truth } from '../src/truth.ts';

const CLOAK: Truth = {
  kind: 'wondrous',
  magic: true,
  name: 'Cloak of Protection',
  seen: 'A gray cloak',
  revealed: false,
  about: '+1 to your Armor Class.',
  attunement: true,
  price: 40_000,
  weight: null,
};
const WARE: Ware = { id: 'w', name: 'Tent', hides: '', truth: null, price: 200, quantity: 2 };
const SHOP: Shop = { id: 's', version: 1, name: 'The Three Nets', keeperId: null, wares: [WARE] };
const PURCHASE = { wareId: 'w', heroId: 'wren', quantity: 1, price: 200, common: true };
const SALE = { shopId: 's', heroId: 'wren', at: 0, name: 'Shortbow', lootId: null, quantity: 1 };

/** Puts things on an empty sheet. */
function carrying(...items: Partial<Sheet['items'][number]>[]): Sheet {
  return { ...EMPTY_SHEET, items: items.map((item) => ({ ...NEW_LINES.items, ...item })) };
}

/** Makes sure that something was not refused. */
function agreed<T extends object>(result: T | string): T {
  expect(result).toBeTypeOf('object');
  return result as T;
}

describe('a price', () => {
  it('reads what people write, in both languages', () => {
    const prices: [string, number][] = [
      ['50 or', 5000],
      ['50', 5000],
      ['50 gp', 5000],
      ['5 argent', 50],
      ['5 pa', 50],
      ['12 or 5 argent', 1250],
      ['12 or et 5 argent', 1250],
      ['12 gp, 5 sp', 1250],
      ['12gp 5sp and 3cp', 1253],
      ['1,5 or', 150],
      ['2.5 gp', 250],
      ['1 cuivre', 1],
      ['1 pc', 1],
      ['1 pp', 1000],
      ['2 platine', 2000],
      ['1 electrum', 50],
      ['4 000 or', 400_000],
      ['4\u202f000 or', 400_000],
      ['4,000 gp', 400_000],
      ['1 500 pièces d’or', 150_000],
      ['10 pièces d’argent', 100],
      ['10 silver pieces', 100],
      ['0', 0],
      ['free', 0],
      ['gratuit', 0],
    ];
    for (const [text, price] of prices) expect([text, readPrice(text)]).toEqual([text, price]);
    for (const text of ['', ' ', 'or', 'cher', '-5 or', '5 pommes', '3 or cher', '99999999999'])
      expect([text, readPrice(text)]).toEqual([text, null]);
  });

  it('is written with as much gold as possible', () => {
    expect(coinsOf(1253)).toEqual({ ...NO_COINS, gp: 12, sp: 5, cp: 3 });
    expect(coinsOf(0)).toEqual(NO_COINS);
    expect(totalOf(coinsOf(MAX_PRICE))).toBe(MAX_PRICE);
  });

  it('is halved for what the group sells, without the crumbs', () => {
    expect(halfPrice(2500)).toBe(1250);
    expect(halfPrice(5)).toBe(2);
    expect(halfPrice(1)).toBe(0);
  });
});

describe('paying', () => {
  it('takes the coins of the price first', () => {
    const purse = { ...NO_COINS, gp: 63, sp: 30 };
    expect(payment(purse, 5000)).toEqual({ ...NO_COINS, gp: -50 });
  });

  it('then takes smaller ones', () => {
    const purse = { ...NO_COINS, pp: 3, gp: 1, sp: 30 };
    expect(payment(purse, 300)).toEqual({ ...NO_COINS, gp: -1, sp: -20 });
  });

  it('at last breaks a bigger one, and gives the change', () => {
    expect(payment({ ...NO_COINS, gp: 1 }, 50)).toEqual({ ...NO_COINS, gp: -1, sp: 5 });
    expect(payment({ ...NO_COINS, pp: 1 }, 1)).toEqual({
      ...NO_COINS,
      pp: -1,
      gp: 9,
      sp: 9,
      cp: 9,
    });
  });

  it('refuses when there is not enough, and never loses a coin otherwise', () => {
    expect(payment({ ...NO_COINS, gp: 3 }, 301)).toBeNull();
    let seed = 7;
    /** Draws a number, always the same ones. */
    const draw = (most: number) => (seed = (seed * 48_271) % 2_147_483_647) % (most + 1);
    for (let turn = 0; turn < 20_000; turn += 1) {
      const purse = { pp: draw(3), gp: draw(20), ep: draw(4), sp: draw(40), cp: draw(90) };
      const price = draw(totalOf(purse) + 50);
      const moved = payment(purse, price);
      if (price > totalOf(purse)) {
        expect(moved).toBeNull();
        continue;
      }
      expect(totalOf(moved!)).toBe(-price || 0);
      for (const coin of ['pp', 'gp', 'ep', 'sp', 'cp'] as const)
        expect(purse[coin] + moved![coin]).toBeGreaterThanOrEqual(0);
    }
  });
});

describe('buying', () => {
  const hands = { purse: { ...NO_COINS, gp: 63, sp: 30 }, sheet: EMPTY_SHEET };
  const potion = { ...WARE, name: 'Healing potion', price: 5000 };

  it('moves the money, the thing and the stock, and all of it comes back', () => {
    const shop = { ...SHOP, wares: [potion] };
    const done = agreed(buy(shop, hands, { ...PURCHASE, price: 5000 }));
    expect(done.hands.purse).toEqual({ ...NO_COINS, gp: 13, sp: 30 });
    expect(done.hands.sheet!.items).toMatchObject([{ name: 'Healing potion', quantity: 1 }]);
    expect(done.shop.wares[0]!.quantity).toBe(1);
    const back = undoBuy(done.shop, done.hands, done.trade);
    expect(back.hands.purse).toEqual(hands.purse);
    expect(back.hands.sheet!.items).toEqual([]);
    expect(back.shop!.wares).toEqual(shop.wares);
  });

  it('can be paid by the character', () => {
    const sheet = { ...EMPTY_SHEET, coins: { ...EMPTY_SHEET.coins, gp: 1 } };
    const done = agreed(buy(SHOP, { ...hands, sheet }, { ...PURCHASE, price: 50, common: false }));
    expect(done.hands.purse).toEqual(hands.purse);
    expect(coinsOn(done.hands.sheet!)).toEqual({ ...NO_COINS, sp: 5 });
  });

  it('says why it cannot happen', () => {
    /** Tries to buy, with some changes. */
    const attempt = (change: object, held: Hands & { sheet: Sheet } = hands) =>
      buy(SHOP, held, { ...PURCHASE, ...change });
    expect(attempt({ wareId: 'x' })).toBe('missing');
    expect(attempt({ quantity: 3 })).toBe('sold-out');
    expect(attempt({ price: 9000 })).toBe('too-expensive');
    const full = carrying(...Array.from({ length: MAX_LINES }, (_, at) => ({ name: `${at}` })));
    expect(attempt({}, { ...hands, sheet: full })).toBe('full');
  });

  it('never runs out of what has no number', () => {
    const shop = { ...SHOP, wares: [{ ...WARE, quantity: null }] };
    const done = agreed(buy(shop, hands, { ...PURCHASE, quantity: 9 }));
    expect(done.shop.wares[0]!.quantity).toBeNull();
  });

  it('adds to what the character already has, unless it is not the same in truth', () => {
    const arrows = carrying({ name: 'Tent', quantity: 3, weight: 2 });
    const done = agreed(buy(SHOP, { ...hands, sheet: arrows }, PURCHASE));
    expect(done.hands.sheet!.items).toMatchObject([{ name: 'Tent', quantity: 4, weight: 2 }]);
    expect(undoBuy(null, done.hands, done.trade).hands.sheet!.items).toEqual(arrows.items);

    const shop = { ...SHOP, wares: [{ ...WARE, name: 'A gray cloak', truth: CLOAK }] };
    const gray = carrying({ name: 'A gray cloak', quantity: 1 });
    const two = agreed(buy(shop, { ...hands, sheet: gray }, PURCHASE)).hands.sheet!.items;
    expect(two).toHaveLength(2);
    expect(two[1]).toMatchObject({ magic: true, truth: CLOAK });
  });

  it('takes back what was revealed and put on since', () => {
    const shop = { ...SHOP, wares: [{ ...WARE, name: 'A gray cloak', truth: CLOAK }] };
    const done = agreed(buy(shop, hands, PURCHASE));
    const [item] = done.hands.sheet!.items;
    const worn = { ...item!, name: CLOAK.name, attuned: true, truth: { ...CLOAK, revealed: true } };
    const after = undoBuy(
      done.shop,
      { ...done.hands, sheet: { ...EMPTY_SHEET, items: [worn] } },
      done.trade,
    );
    expect(after.hands.sheet!.items).toEqual([]);
  });

  it('gives the money back even when the change was spent', () => {
    const purse = { ...NO_COINS, gp: 1 };
    const done = agreed(buy(SHOP, { ...hands, purse }, { ...PURCHASE, price: 50 }));
    expect(done.hands.purse).toEqual({ ...NO_COINS, sp: 5 });
    const spent = { ...done.hands, purse: NO_COINS };
    expect(totalOf(undoBuy(done.shop, spent, done.trade).hands.purse)).toBe(50);
  });
});

describe('selling', () => {
  const bow = { name: 'Shortbow', quantity: 1, weight: 1 };
  const hands = { purse: NO_COINS, sheet: carrying({ name: 'Rope', quantity: 1 }, bow) };
  const sale = { ...SALE, at: 1, price: 1250, common: true };

  it('takes the thing off the sheet, and puts it back where it was', () => {
    const done = agreed(sell(hands, sale, null));
    expect(done.hands.purse).toEqual({ ...NO_COINS, gp: 12, sp: 5 });
    expect(done.hands.sheet!.items.map(({ name }) => name)).toEqual(['Rope']);
    expect(undoSell(done.hands, done.trade)).toEqual(hands);
  });

  it('pays the character when asked', () => {
    const done = agreed(sell(hands, { ...sale, common: false }, null));
    expect(done.hands.purse).toEqual(NO_COINS);
    expect(coinsOn(done.hands.sheet!)).toEqual({ ...NO_COINS, gp: 12, sp: 5 });
  });

  it('finds the thing by its name when another window moved it', () => {
    const done = agreed(sell(hands, { ...sale, at: 0 }, null));
    expect(done.hands.sheet!.items.map(({ name }) => name)).toEqual(['Rope']);
    expect(sell(hands, { ...sale, name: 'Longbow' }, null)).toBe('missing');
    expect(sell(hands, { ...sale, quantity: 2 }, null)).toBe('missing');
  });

  it('sells some of what the group found, and adds them again', () => {
    const arrows: Loot = {
      ...{ id: 'l', name: 'Arrow', hides: '', chapterId: null, heroId: null },
      ...{ quantity: 20, truth: null },
    };
    const loot = { ...sale, heroId: null, lootId: 'l', quantity: 15, price: 2 };
    const done = agreed(sell({ purse: NO_COINS, sheet: null }, loot, arrows));
    expect(done.hands.purse).toEqual({ ...NO_COINS, sp: 3 });
    expect(done.loot!.quantity).toBe(5);
    expect(done.trade.loot!.quantity).toBe(15);
    expect(undoSell(done.hands, done.trade)).toEqual({ purse: NO_COINS, sheet: null });
    expect(sell({ purse: NO_COINS, sheet: null }, loot, null)).toBe('missing');
  });

  it('takes the worth of the sale back when its coins were changed since', () => {
    const { hands: after, trade } = agreed(sell(hands, sale, null));
    /** Undoes the sale with another purse. */
    const undo = (purse: object, last: Trade = trade) =>
      undoSell({ ...after, purse: { ...NO_COINS, ...purse } }, last) as Hands;
    expect(undo({ pp: 2 }).purse).toEqual({ ...NO_COINS, gp: 7, sp: 5 });
    expect(undo({ gp: 3 }).purse).toEqual(NO_COINS);
  });
});

describe('a shop that the players see', () => {
  it('never says what an unknown object is', () => {
    const wares = [
      { ...WARE, name: 'Zither', price: null },
      { ...WARE, id: 'c', name: 'A gray cloak', hides: 'It burns.', truth: CLOAK, quantity: 0 },
    ];
    const mabel = {
      ...{ id: 'm', side: 'other', name: 'Mabel', figure: 'rogue', color: 'rust', imageId: null },
      sheet: { ...EMPTY_SHEET, shownName: 'The innkeeper', hides: 'She knows.' },
    } as unknown as Creature;
    const seen = seenShop({ ...SHOP, keeperId: 'm', wares }, mabel);
    expect(seen).toEqual({
      name: 'The Three Nets',
      keeper: {
        ...{ name: 'The innkeeper', side: 'other', figure: 'rogue', color: 'rust', imageId: null },
      },
      wares: [
        { name: 'A gray cloak', price: 200, quantity: 0 },
        { name: 'Zither', price: null, quantity: 2 },
      ],
    });
    for (const secret of ['Protection', 'Armor', 'burns', 'Mabel', 'knows'])
      expect(JSON.stringify(seen)).not.toContain(secret);
  });
});
