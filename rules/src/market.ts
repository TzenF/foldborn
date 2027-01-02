import type { Creature } from './campaign.ts';
import {
  type Coins,
  type Loot,
  NO_COINS,
  addCoins,
  canSpend,
  heldIn,
  opposite,
  pay,
} from './loot.ts';
import {
  COINS,
  type Coin,
  type Item,
  MAX_LINES,
  MAX_QUANTITY,
  NEW_LINES,
  type Sheet,
} from './sheet.ts';
import { type Truth, sameTruth } from './truth.ts';

/** What each metal is worth, in copper pieces. */
export const WORTH: Readonly<Record<Coin, number>> = { pp: 1000, gp: 100, ep: 50, sp: 10, cp: 1 };
/** The metals a price is written in, the most precious first. */
export const PRICE_METALS = ['gp', 'sp', 'cp'] as const;
/** The highest price, in copper pieces: what a sheet can hold in gold. */
export const MAX_PRICE = 9_999_999 * WORTH.gp;
/** The smallest coins first. */
const SMALLEST: readonly Coin[] = [...COINS].reverse();

/** Something a shop sells. */
export interface Ware {
  readonly id: string;
  /** What the players read. */
  readonly name: string;
  /** What it hides, for the game master alone. */
  readonly hides: string;
  readonly truth: Truth | null;
  /** For one of them, in copper pieces; nothing as long as nobody wrote it. */
  readonly price: number | null;
  /** How many are left; nothing when there are as many as they want. */
  readonly quantity: number | null;
}

/** What the reader writes about a shop. */
export interface ShopContent {
  readonly name: string;
  /** Who keeps it, among the people the game master plays; nobody when nothing. */
  readonly keeperId: string | null;
  readonly wares: readonly Ware[];
}

export interface Shop extends ShopContent {
  readonly id: string;
  readonly version: number;
}

/** How many things a shop can sell, and how many shops a campaign can have. */
export const MAX_WARES = 200;
export const MAX_SHOPS = 100;

/** Someone who keeps a shop, as the players see them. */
export type SeenKeeper = Pick<Creature, 'name' | 'side' | 'figure' | 'color' | 'imageId'>;

/** All that the players receive of a shop: never the real name of what they do not know, nor what it hides. */
export interface SeenShop {
  readonly name: string;
  readonly keeper: SeenKeeper | null;
  readonly wares: readonly Pick<Ware, 'name' | 'price' | 'quantity'>[];
}

/** Keeps what the players may know of a shop, in alphabetical order. */
export function seenShop({ name, wares }: Shop, keeper: Creature | null): SeenShop {
  return {
    name,
    keeper: keeper && {
      name: keeper.sheet.shownName.trim() || keeper.name,
      side: keeper.side,
      figure: keeper.figure,
      color: keeper.color,
      imageId: keeper.imageId,
    },
    wares: inOrder(wares).map((ware) => ({
      name: ware.name,
      price: ware.price,
      quantity: ware.quantity,
    })),
  };
}

/** Puts things in alphabetical order. */
export function inOrder<T extends { readonly name: string }>(things: readonly T[]): T[] {
  return [...things].sort((a, b) => a.name.localeCompare(b.name));
}

/** Adds up coins, in copper pieces. */
export function totalOf(coins: Readonly<Partial<Record<Coin, number | null>>>): number {
  return COINS.reduce((total, coin) => total + (coins[coin] ?? 0) * WORTH[coin], 0);
}

/** Writes a price in coins: as much gold as possible, then silver, then copper. */
export function coinsOf(price: number): Coins {
  const gp = Math.floor(price / WORTH.gp);
  const sp = Math.floor((price % WORTH.gp) / WORTH.sp);
  return { ...NO_COINS, gp, sp, cp: price % WORTH.sp };
}

/**
 * Works out which coins leave a purse, and which ones come back, to pay a price: first the metal of the price, then
 * smaller ones, and at last a bigger one is broken. Nothing when there is not enough.
 */
export function payment(purse: Coins, price: number): Coins | null {
  if (totalOf(purse) < price) return null;
  const left: Record<Coin, number> = { ...purse };
  const wanted = coinsOf(price);
  const missing = COINS.find((coin) => purse[coin] < wanted[coin]);
  let rest = price;
  /** Takes some coins of one metal out of the purse, as far as it has them. */
  const take = (coin: Coin, count: number) => {
    const taken = Math.min(left[coin], count);
    left[coin] -= taken;
    rest -= taken * WORTH[coin];
  };
  for (const coin of COINS) take(coin, wanted[coin]);
  if (missing) {
    const smaller = COINS.filter((coin) => WORTH[coin] < WORTH[missing]);
    for (const coin of smaller) take(coin, Math.floor(rest / WORTH[coin]));
  }
  for (const coin of SMALLEST) if (rest > 0) take(coin, Math.ceil(rest / WORTH[coin]));
  const change = coinsOf(-rest);
  return fromEach((coin) => left[coin] + change[coin] - purse[coin]);
}

/** Works out something for every metal. */
function fromEach(count: (coin: Coin) => number): Coins {
  // Never −0: it would not be equal to 0.
  return Object.fromEntries(COINS.map((coin) => [coin, count(coin) || 0])) as Record<Coin, number>;
}

/** The words a metal can be written with, in both languages. */
const METALS: Readonly<Record<Coin, RegExp>> = {
  pp: /^(pp|plat\w*)$/u,
  gp: /^(po|ors?|gp?|gold|)$/u,
  ep: /^(pe|ep|elec\w*)$/u,
  sp: /^(pa|arg\w*|sp?|silver)$/u,
  cp: /^(pc|cuiv\w*|cp?|copper)$/u,
};

/**
 * Reads a price as people write it, in copper pieces: “50 gp”, « 12 or et 5 argent », « 1,5 or ». A number alone is
 * gold, and what is free costs nothing. Nothing when it makes no sense.
 */
export function readPrice(text: string): number | null {
  const plain = text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/(\d)[\s\u00a0\u202f](?=\d{3}(?!\d))/gu, '$1')
    .replace(/(\d),(?=\d{3}(?!\d))/gu, '$1')
    .replace(/\b(et|and|pieces?|de|d)\b['’]?|\+/gu, ' ')
    .trim();
  if (!plain) return null;
  if (/^(free|gratuite?s?)$/u.test(plain)) return 0;
  const pieces = [...plain.matchAll(/(\d+(?:[.,]\d+)?)\s*([a-z]*)[\s.,]*/gu)];
  if (!pieces.length || pieces.map(([all]) => all).join('') !== plain) return null;
  let price = 0;
  for (const [, number, word] of pieces) {
    const coin = COINS.find((one) => METALS[one].test(word!));
    if (!coin) return null;
    price += Number(number!.replace(',', '.')) * WORTH[coin];
  }
  const whole = Math.round(price);
  return whole <= MAX_PRICE ? whole : null;
}

/** What a merchant gives for something: half of what it is worth new, without the crumbs. */
export function halfPrice(price: number): number {
  return Math.floor(price / 2);
}

/** What is bought: how many, at what price each, for whom, and with whose money. */
export interface Purchase {
  readonly wareId: string;
  readonly heroId: string;
  readonly quantity: number;
  /** For one of them, in copper pieces. */
  readonly price: number;
  /** Paid by the purse of the group; otherwise by the character who receives it. */
  readonly common: boolean;
}

/** What is sold: a line of a sheet, or something nobody carries yet. */
export interface Sale {
  /** The shop where it happens, only to say it again there. */
  readonly shopId: string;
  /** Who sells it; nobody for the loot. */
  readonly heroId: string | null;
  /** The line of the sheet, and its name, in case another window moved it. */
  readonly at: number;
  readonly name: string;
  /** What is sold from the loot. */
  readonly lootId: string | null;
  readonly quantity: number;
  readonly price: number;
  readonly common: boolean;
}

/** The last thing bought or sold, with all it takes to undo it. */
export interface Trade {
  readonly kind: 'buy' | 'sell';
  readonly shopId: string;
  readonly heroId: string | null;
  readonly common: boolean;
  readonly name: string;
  readonly quantity: number;
  /** For all of them, in copper pieces. */
  readonly price: number;
  /** What the purse that paid, or was paid, gained or lost. */
  readonly coins: Coins;
  readonly wareId: string | null;
  /** The line that reached the sheet, or left it, and where it was. */
  readonly item: Item | null;
  readonly at: number;
  readonly loot: Loot | null;
}

/** Why something can be neither bought nor sold. */
export type Refusal = 'missing' | 'sold-out' | 'too-expensive' | 'full';

/** The money and the sheet that a trade changes. */
export interface Hands {
  readonly purse: Coins;
  /** The sheet of the character, unless the loot is being sold. */
  readonly sheet: Sheet | null;
}

/** Reads the coins of a sheet: a metal nobody wrote about counts for none. */
export function coinsOn(sheet: Pick<Sheet, 'coins'>): Coins {
  return fromEach((coin) => sheet.coins[coin] ?? 0);
}

/** Changes the purse that pays or is paid, and tells what really moved: no purse goes under zero, nor over its limit. */
function move(hands: Hands, common: boolean, coins: Coins): { hands: Hands; moved: Coins } {
  if (common || !hands.sheet) {
    const purse = addCoins(hands.purse, coins);
    return {
      hands: { ...hands, purse },
      moved: fromEach((coin) => purse[coin] - hands.purse[coin]),
    };
  }
  const { sheet, moved } = pay(hands.sheet, coins);
  return { hands: { ...hands, sheet }, moved };
}

/** Tells whether something can be counted on this line of a sheet, instead of taking a new one. */
function goesWith(line: Item, item: Item): boolean {
  const held = heldIn(line);
  return (
    !line.lootId &&
    !line.secret &&
    !line.attuned &&
    held.name === item.name.trim() &&
    held.hides === item.hides &&
    // Arrows written by hand are the same as those of a shop.
    (sameTruth(line.truth, item.truth) || (!line.truth && !item.magic)) &&
    held.quantity + (item.quantity ?? 1) <= MAX_QUANTITY
  );
}

/** Puts something on a sheet, with what is alike; nothing when the sheet is full. */
function carry(sheet: Sheet, item: Item): Sheet | null {
  const same = sheet.items.findIndex((line) => goesWith(line, item));
  if (same >= 0)
    return count(sheet, same, heldIn(sheet.items[same]!).quantity + (item.quantity ?? 1));
  return sheet.items.length < MAX_LINES ? { ...sheet, items: [...sheet.items, item] } : null;
}

/** Changes how many a line holds; none takes it off. */
function count(sheet: Sheet, at: number, quantity: number): Sheet {
  const items = sheet.items.flatMap((line, place) => {
    if (place !== at) return [line];
    return quantity > 0 ? [{ ...line, name: heldIn(line).name, quantity }] : [];
  });
  return { ...sheet, items };
}

/** Writes something bought as a line of a sheet, with its weight and what it does. */
function boughtItem({ name, hides, truth }: Ware, quantity: number): Item {
  const item = { ...NEW_LINES.items, name, hides, quantity };
  return truth ? { ...item, magic: truth.magic, weight: truth.weight, truth } : item;
}

/** Changes how many of something a shop has left; what has no number never runs out. */
function stock(shop: Shop, wareId: string, more: number): Shop {
  const wares = shop.wares.map((ware) =>
    ware.id === wareId && ware.quantity !== null
      ? { ...ware, quantity: Math.min(MAX_QUANTITY, Math.max(0, ware.quantity + more)) }
      : ware,
  );
  return { ...shop, wares };
}

/** Buys something: the money leaves, the thing arrives on the sheet, and the shop has less of it. */
export function buy(
  shop: Shop,
  hands: Hands & { readonly sheet: Sheet },
  { wareId, heroId, quantity, price, common }: Purchase,
): { shop: Shop; hands: Hands; trade: Trade } | Refusal {
  const ware = shop.wares.find(({ id }) => id === wareId);
  if (!ware) return 'missing';
  if (ware.quantity !== null && ware.quantity < quantity) return 'sold-out';
  const coins = payment(common ? hands.purse : coinsOn(hands.sheet), price * quantity);
  if (!coins) return 'too-expensive';
  const item = boughtItem(ware, quantity);
  const paid = move(hands, common, coins);
  const sheet = carry(paid.hands.sheet!, item);
  if (!sheet) return 'full';
  return {
    shop: stock(shop, wareId, -quantity),
    hands: { ...paid.hands, sheet },
    trade: {
      ...{
        kind: 'buy',
        shopId: shop.id,
        heroId,
        common,
        wareId,
        quantity,
        item,
        loot: null,
        at: 0,
      },
      name: ware.name,
      price: price * quantity,
      coins: paid.moved,
    },
  };
}

/** Finds the line of a sheet to sell, even when another window moved it. */
function soldLine({ items }: Sheet, { at, name }: Pick<Sale, 'at' | 'name'>): number {
  return items[at]?.name === name ? at : items.findIndex((item) => item.name === name);
}

/** Sells something: it leaves the sheet or the loot, and the money arrives. */
export function sell(
  hands: Hands,
  sale: Sale,
  loot: Loot | null,
): { hands: Hands; loot: Loot | null; trade: Trade } | Refusal {
  const { shopId, heroId, quantity, price } = sale;
  const common = sale.common || !heroId;
  const paid = move(hands, common, coinsOf(price * quantity));
  const trade = {
    ...{ kind: 'sell' as const, shopId, heroId, common, quantity, wareId: null },
    price: price * quantity,
    coins: paid.moved,
  };
  if (!heroId) {
    if (!loot || loot.quantity < quantity) return 'missing';
    const left = { ...loot, quantity: loot.quantity - quantity };
    const sold = { ...loot, quantity };
    return {
      hands: paid.hands,
      loot: left,
      trade: { ...trade, name: loot.name, item: null, at: 0, loot: sold },
    };
  }
  const sheet = paid.hands.sheet;
  const at = sheet ? soldLine(sheet, sale) : -1;
  const line = sheet?.items[at];
  if (!sheet || !line) return 'missing';
  const held = heldIn(line);
  if (held.quantity < quantity) return 'missing';
  return {
    hands: { ...paid.hands, sheet: count(sheet, at, held.quantity - quantity) },
    loot: null,
    trade: {
      ...trade,
      name: held.name,
      item: { ...line, name: held.name, quantity },
      at,
      loot: null,
    },
  };
}

/** Gives the money of a trade back: the same coins when they are still there, or others worth as much. */
function refund(hands: Hands, { common, coins, price, kind }: Trade): Hands {
  const back = opposite(coins);
  const taken = fromEach((coin) => Math.max(0, -back[coin]));
  const held = common || !hands.sheet ? hands.purse : coinsOn(hands.sheet);
  if (canSpend(held, taken)) return move(hands, common, back).hands;
  // The change was spent, or the gold of a sale was broken.
  const worth = kind === 'buy' ? coinsOf(price) : (payment(held, price) ?? opposite(held));
  return move(hands, common, worth).hands;
}

/** Tells whether a line of a sheet is what was bought, even if it was revealed or made to work since. */
function isBought(line: Item, item: Item): boolean {
  if (line.lootId) return false;
  if (line.truth && item.truth) return line.truth.name === item.truth.name;
  return heldIn(line).name === item.name;
}

/** Undoes a purchase: the money comes back, and the thing goes back to the shop, as far as it is still there. */
export function undoBuy(
  shop: Shop | null,
  hands: Hands,
  trade: Trade,
): { shop: Shop | null; hands: Hands } {
  const back = refund(hands, trade);
  const { sheet } = back;
  const bought = (sheet?.items ?? []).map((line) => isBought(line, trade.item!));
  const at = bought.lastIndexOf(true);
  const left = sheet && at >= 0 ? heldIn(sheet.items[at]!).quantity - trade.quantity : 0;
  return {
    shop: shop && stock(shop, trade.wareId!, trade.quantity),
    hands: sheet && at >= 0 ? { ...back, sheet: count(sheet, at, left) } : back,
  };
}

/** Tells whether two lines of a sheet only differ by how many they hold. */
function areTwins(one: Item, other: Item): boolean {
  return (
    heldIn(one).name === heldIn(other).name &&
    one.hides === other.hides &&
    one.weight === other.weight &&
    one.magic === other.magic &&
    one.secret === other.secret &&
    one.lootId === other.lootId &&
    !!one.attuned === !!other.attuned &&
    sameTruth(one.truth, other.truth)
  );
}

/** Undoes a sale: the money leaves, and the thing comes back where it was. */
export function undoSell(hands: Hands, trade: Trade): Hands | 'full' {
  const back = refund(hands, trade);
  const { sheet } = back;
  const { item, at } = trade;
  if (!sheet || !item) return back;
  const same = sheet.items.findIndex((line) => areTwins(line, item));
  if (same >= 0) {
    const quantity = heldIn(sheet.items[same]!).quantity + trade.quantity;
    return { ...back, sheet: count(sheet, same, Math.min(MAX_QUANTITY, quantity)) };
  }
  if (sheet.items.length >= MAX_LINES) return 'full';
  const items = [...sheet.items.slice(0, at), item, ...sheet.items.slice(at)];
  return { ...back, sheet: { ...sheet, items } };
}
