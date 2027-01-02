import type { Creature } from '@rules/campaign';
import { type Coins, NO_COINS } from '@rules/loot';
import { type Purchase, type Shop } from '@rules/market';
import { byId } from '../../testing/page';
import { BRANN, INN, WREN } from '../../testing/samples';
import { show } from '../../testing/show';
import { Buy } from './buy';

const RICH: Creature = {
  ...WREN,
  sheet: { ...WREN.sheet, coins: { ...NO_COINS, gp: 500 } },
};

describe('Buy', () => {
  /** Opens the inn for two players, with a common purse. */
  async function open(purse: Partial<Coins> = {}, shop: Shop = INN, heroes = [BRANN, RICH]) {
    const page = await show(Buy, { shop, purse: { ...NO_COINS, ...purse }, heroes, round: 0 });
    const bought: Purchase[] = [];
    page.fixture.componentInstance.bought.subscribe((purchase) => bought.push(purchase));
    const button = () => byId<HTMLButtonElement>(page.root, 'buy');
    /** Reads what is said about a purse. */
    const purseOf = (id: string) => page.words(byId(page.root, id).closest('label')!);
    return { ...page, bought, button, purseOf };
  }

  it('lists what is sold in alphabetical order, with how many are left and the price', async () => {
    const { list } = await open();
    expect(list('line')).toEqual([
      'A grey cloak 1 left 400 gold',
      'Potion sold out 50 gold',
      'Rope 1 gold',
    ]);
  });

  it('buys for someone with the common purse, and says what will be left in it', async () => {
    const { click, button, purseOf, bought } = await open({ gp: 63, sp: 30 });
    await click('line', 2);
    await click('for', 1);
    await click('more');
    expect(button().textContent!.trim()).toBe('Buy for 2 gold');
    expect(purseOf('common')).toBe(
      'The common purse 63 gold and 30 silver. 61 gold and 30 silver will be left.',
    );
    await click('buy');
    expect(bought).toEqual([
      { wareId: 'rope', heroId: 'wren', quantity: 2, price: 100, common: true },
    ]);
  });

  it('says how much is missing, and lets the price or the purse be changed', async () => {
    const { click, write, button, purseOf, bought } = await open({ gp: 300 });
    await click('for', 1);
    expect(purseOf('common')).toContain('300 gold. 100 gold missing.');
    expect(button().disabled).toBe(true);
    await click('own');
    expect(purseOf('own')).toContain('Wren 500 gold. 100 gold will be left.');
    expect(button().disabled).toBe(false);
    await click('common');
    await write('price-gp', '300');
    expect(purseOf('common')).toContain('Nothing will be left.');
    await click('buy');
    expect(bought[0]).toMatchObject({ wareId: 'cloak', price: 30_000, common: true });
  });

  it('never sells what is sold out, nor more than there is', async () => {
    const { click, button, root } = await open({ gp: 999 });
    expect(byId<HTMLButtonElement>(root, 'more').disabled).toBe(true);
    await click('line', 1);
    expect(button().disabled).toBe(true);
  });

  it('starts again from one, at the price of the shop, after each trade', async () => {
    const { click, write, give, button } = await open({ gp: 999 });
    await click('line', 2);
    await click('more');
    await write('price-gp', '7');
    expect(button().textContent).toContain('14 gold');
    await give('round', 1);
    expect(button().textContent).toContain('Buy for 1 gold');
  });

  it('waits for a price when there is none, and accepts a gift', async () => {
    const wares = [{ ...INN.wares[0]!, price: null }];
    const { read, button, write, click, bought } = await open({}, { ...INN, wares });
    expect(read('line')).toBe('Rope up to you');
    expect(button().disabled).toBe(true);
    await write('price-gp', '0');
    await click('buy');
    expect(bought[0]).toMatchObject({ price: 0 });
  });

  it('asks for players first, and says when the shop is empty', async () => {
    const { root, give } = await open({}, INN, []);
    expect(root.textContent).toContain('Add your players first');
    expect(root.querySelector('[data-testid="buy"]')).toBeNull();
    await give('shop', { ...INN, wares: [] });
    expect(byId(root, 'empty').textContent).toBe('This shop sells nothing yet.');
  });
});
