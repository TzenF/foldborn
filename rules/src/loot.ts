import { COINS, type Coin, type Item, MAX_COINS, NEW_LINES, type Sheet } from './sheet.ts';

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
}

/** What is written about something just found. */
export type NewLoot = Pick<Loot, 'name' | 'hides' | 'chapterId'>;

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

/** Writes something found as a line of a sheet. “3 potions” already says how many. */
export function itemOf({ name, hides }: Pick<Loot, 'name' | 'hides'>): Item {
  return { ...NEW_LINES.items, name, hides, quantity: /^\d/.test(name) ? null : 1 };
}

/** Takes a thing back from a sheet: the last line of that name, if it is still there. */
export function takeBack(sheet: Sheet, { name }: Pick<Loot, 'name'>): Sheet {
  const at = sheet.items.map((item) => item.name.trim()).lastIndexOf(name.trim());
  return { ...sheet, items: sheet.items.filter((_, index) => index !== at) };
}
