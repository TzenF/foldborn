import { coinsOf } from '@rules/market';
import type { Coins } from '@rules/loot';
import { COINS } from '@rules/sheet';
import type { Language } from './language';

type Words = Pick<Language, 'code' | 'texts'>;

/** Writes coins in one phrase: “43 gold, 15 silver and 2 copper”. */
export function sayCoins(coins: Coins, language: Words): string {
  const { sheet, loot } = language.texts();
  const words = COINS.filter((coin) => coins[coin]).map(
    (coin) => `${coins[coin].toLocaleString(language.code())} ${sheet.coins[coin]}`,
  );
  const last = words.pop() ?? '';
  return words.length ? `${words.join(', ')} ${loot.and} ${last}` : last;
}

/** Writes a price: “12 gold and 5 silver”, or that it costs nothing. */
export function sayPrice(price: number, language: Words): string {
  return sayCoins(coinsOf(price), language) || language.texts().shop.free;
}
