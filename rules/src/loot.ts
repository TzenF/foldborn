import {
  COINS,
  type Coin,
  type Item,
  MAX_COINS,
  MAX_QUANTITY,
  NEW_LINES,
  type Sheet,
} from './sheet.ts';
import { type Truth, sameTruth } from './truth.ts';

/** Something the group found. */
export interface Loot {
  readonly id: string;
  readonly name: string;
  /** What it hides, for the game master alone. */
  readonly hides: string;
  /** The chapter where it was found. */
  readonly chapterId: string | null;
  /** The player's character who carries it now; nothing as long as nobody has it. */
  readonly heroId: string | null;
  /** How many there are. For what was given, it is read on the sheet of who carries it. */
  readonly quantity: number;
  /** What it really is, when the application knows it. */
  readonly truth: Truth | null;
}

/** What is written about something just found. A page opened before the update says nothing of what it really is. */
export type NewLoot = Pick<Loot, 'name' | 'hides' | 'chapterId' | 'quantity'> &
  Partial<Pick<Loot, 'truth'>>;

export type Coins = Readonly<Record<Coin, number>>;

/** What each one received the last time the money was shared, to undo it. */
export interface Share {
  readonly coins: Coins;
  readonly heroIds: readonly string[];
}

/** The money that belongs to the whole group. */
export interface Purse {
  readonly coins: Coins;
  /** Nothing once undone, or once the purse has changed since. */
  readonly share: Share | null;
}

/** All that the group has and nobody carries, with what was already given. */
export interface Treasure {
  /** The oldest first. */
  readonly loot: readonly Loot[];
  readonly purse: Purse;
}

/** The longest phrase about what an item hides. */
export const MAX_HIDES = 300;
/** How many things a campaign remembers. */
export const MAX_LOOT = 1000;

/** Works out something for every metal. */
function forEach(count: (coin: Coin) => number): Coins {
  return Object.fromEntries(COINS.map((coin) => [coin, count(coin)])) as Record<Coin, number>;
}

export const NO_COINS: Coins = forEach(() => 0);

/** Reads coins as they were saved: a metal nobody wrote about counts for none. */
export function completeCoins(saved: Partial<Coins>): Coins {
  return { ...NO_COINS, ...saved };
}

/** Tells whether there is any coin at all. */
export function hasCoins(coins: Coins): boolean {
  return COINS.some((coin) => coins[coin] > 0);
}

/** Adds coins, or takes them away when they are negative; never under zero, never more than a sheet can hold. */
export function addCoins(coins: Coins, more: Coins): Coins {
  return forEach((coin) => Math.min(MAX_COINS, Math.max(0, coins[coin] + more[coin])));
}

/** Tells whether the purse holds enough to spend that, metal by metal. */
export function canSpend(purse: Coins, spent: Coins): boolean {
  return COINS.every((coin) => purse[coin] >= spent[coin]);
}

/** Shares coins equally, metal by metal: what each one receives, and what cannot be shared. */
export function shareOut(coins: Coins, count: number): { each: Coins; left: Coins } {
  const each = forEach((coin) => (count ? Math.floor(coins[coin] / count) : 0));
  return { each, left: forEach((coin) => coins[coin] - each[coin] * count) };
}

/** Puts coins on a sheet, and tells how many really went there: a purse on a sheet has a limit too. */
export function pay(sheet: Sheet, coins: Coins): { sheet: Sheet; moved: Coins } {
  const before = forEach((coin) => sheet.coins[coin] ?? 0);
  const after = addCoins(before, coins);
  const moved = forEach((coin) => after[coin] - before[coin]);
  // A metal that nobody wrote about stays empty.
  const written = Object.fromEntries(
    COINS.map((coin) => [coin, moved[coin] ? after[coin] : sheet.coins[coin]]),
  ) as Sheet['coins'];
  return { sheet: { ...sheet, coins: written }, moved };
}

/** Takes the opposite of some coins, to take back what was given. */
export function opposite(coins: Coins): Coins {
  return forEach((coin) => -coins[coin] || 0);
}

/** Reads how many there are at the start of what was typed: “3 potions”, or “3 x potions”. */
export function readFound(text: string): Pick<Loot, 'name' | 'quantity'> {
  const [, number, name] = /^([1-9]\d{0,4})\s*[x×]?\s+(\S.*)$/.exec(text.trim()) ?? [];
  return number && name
    ? { name: name.trim(), quantity: Number(number) }
    : { name: text.trim(), quantity: 1 };
}

/** Writes something found as a line of a sheet. */
export function itemOf(
  {
    id,
    name,
    hides,
    truth = null,
  }: Pick<Loot, 'id' | 'name' | 'hides'> & Partial<Pick<Loot, 'truth'>>,
  quantity: number,
): Item {
  const item = { ...NEW_LINES.items, name, hides, quantity, lootId: id };
  return truth ? { ...item, magic: truth.magic, weight: truth.weight, truth } : item;
}

/** Finds the line of a sheet that comes from something found; -1 when it is no longer there. */
export function lineOf({ items }: Sheet, { id, name }: Pick<Loot, 'id' | 'name'>): number {
  const at = items.findIndex(({ lootId }) => lootId === id);
  if (at >= 0) return at;
  // What was given before the lines knew where they come from is found by its name.
  return items.map((item) => !item.lootId && item.name.trim() === name.trim()).lastIndexOf(true);
}

/** Tells what a line of a sheet holds: without a number, its name may say how many. */
export function heldIn({
  name,
  hides,
  quantity,
  truth,
}: Item): Pick<Loot, 'name' | 'hides' | 'quantity' | 'truth'> {
  const held = quantity === null ? readFound(name) : { name: name.trim(), quantity };
  return { ...held, hides, truth: truth ?? null };
}

/** Changes how many a line of a sheet holds; none takes the line off. */
export function recount(sheet: Sheet, at: number, id: string, quantity: number): Sheet {
  return {
    ...sheet,
    items: sheet.items.flatMap((item, index) => {
      if (index !== at) return [item];
      return quantity > 0 ? [{ ...item, name: heldIn(item).name, quantity, lootId: id }] : [];
    }),
  };
}

/** Tells whether two things found are the same, and can be counted together. */
export function areAlike(
  one: Pick<Loot, 'name' | 'hides' | 'quantity' | 'truth'>,
  other: Pick<Loot, 'name' | 'hides' | 'quantity' | 'truth'>,
): boolean {
  return (
    one.name === other.name &&
    one.hides === other.hides &&
    sameTruth(one.truth, other.truth) &&
    one.quantity + other.quantity <= MAX_QUANTITY
  );
}
