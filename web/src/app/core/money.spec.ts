import { signal } from '@angular/core';
import { NO_COINS } from '@rules/loot';
import { readPrice } from '@rules/market';
import { sayCoins, sayPrice } from './money';
import { EN, FR } from './texts';

const english = { code: signal('en' as const), texts: signal(EN) };
const french = { code: signal('fr' as const), texts: signal(FR) };

describe('money', () => {
  it('writes coins and prices the way people say them', () => {
    expect(sayCoins({ ...NO_COINS, gp: 43, sp: 15, cp: 2 }, english)).toBe(
      '43 gold, 15 silver and 2 copper',
    );
    expect(sayPrice(1250, english)).toBe('12 gold and 5 silver');
    expect(sayPrice(0, english)).toBe('free');
    expect(sayPrice(0, french)).toBe('gratuit');
    expect(sayCoins(NO_COINS, french)).toBe('');
  });

  it('can always read again what it wrote', () => {
    for (const language of [english, french])
      for (const price of [0, 1, 20, 50, 105, 1250, 1999, 123_456, 20_000_000])
        expect([price, readPrice(sayPrice(price, language))]).toEqual([price, price]);
  });
});
