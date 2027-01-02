import type { Creature } from '@rules/campaign';
import { NO_COINS } from '@rules/loot';
import type { Sale } from '@rules/market';
import { NEW_LINES } from '@rules/sheet';
import { byId } from '../../testing/page';
import { BRANN, THING, TRUTH, WREN } from '../../testing/samples';
import { show } from '../../testing/show';
import { Sell } from './sell';

const line = NEW_LINES.items;
const ARCHER: Creature = {
  ...WREN,
  sheet: {
    ...WREN.sheet,
    coins: { ...NO_COINS, gp: 2 },
    items: [
      { ...line, name: 'Shortbow' },
      { ...line, name: 'A locket', quantity: 2, hides: 'A portrait inside' },
      { ...line, name: '' },
    ],
  },
};

describe('Sell', () => {
  /** Opens what the players could sell. */
  async function open(inputs: Record<string, unknown> = {}) {
    const page = await show(Sell, {
      purse: { ...NO_COINS, gp: 10 },
      heroes: [BRANN, ARCHER],
      loot: [THING, { ...THING, id: 'given', heroId: 'wren' }],
      round: 0,
      ...inputs,
    });
    const sold: Omit<Sale, 'shopId'>[] = [];
    page.fixture.componentInstance.sold.subscribe((sale) => sold.push(sale));
    return { ...page, sold, button: () => byId<HTMLButtonElement>(page.root, 'sell') };
  }

  it('sells what nobody carries for half of what it is really worth', async () => {
    const { list, read, click, sold } = await open();
    expect(list('line')).toEqual(['A grey cloak 200 gold']);
    expect(read('secret-truth')).toContain(TRUTH.name);
    expect(read('worth')).toContain('New, it is worth 400 gold');
    expect(read('sell')).toBe('Sell for 200 gold');
    await click('sell');
    expect(sold).toEqual([
      {
        ...{ heroId: null, at: 0, name: 'A grey cloak', lootId: 'thing' },
        ...{ quantity: 1, price: 20_000, common: true },
      },
    ]);
  });

  it('sells what someone carries, at the price of the rules found by its name', async () => {
    const { click, list, read, sold } = await open();
    await click('seller', 2);
    expect(list('line')).toEqual([
      'A locket there are 2 up to you',
      'Shortbow 12 gold and 5 silver',
    ]);
    await click('line', 1);
    expect(read('sell')).toBe('Sell for 12 gold and 5 silver');
    await click('own');
    await click('sell');
    expect(sold[0]).toEqual({
      ...{ heroId: 'wren', at: 0, name: 'Shortbow', lootId: null },
      ...{ quantity: 1, price: 1250, common: false },
    });
  });

  it('waits for a price when the rules give none, and sells several at once', async () => {
    const { click, write, read, button, sold, root } = await open();
    await click('seller', 2);
    expect(read('worth')).toBe('Wren has 2 of them. The rules give no price: it is up to you.');
    expect(button().disabled).toBe(true);
    await write('price-gp', '3');
    await click('more');
    expect(byId<HTMLButtonElement>(root, 'more').disabled).toBe(true);
    expect(byId(root, 'common').closest('label')!.textContent).toContain('It will hold 16 gold');
    await click('sell');
    expect(sold[0]).toMatchObject({ name: 'A locket', at: 1, quantity: 2, price: 300 });
  });

  it('gives no price by itself in a campaign without the rules', async () => {
    const { click, list } = await open({ hasRules: false });
    await click('seller', 2);
    expect(list('line')[1]).toBe('Shortbow up to you');
  });

  it('says when someone carries nothing', async () => {
    const { click, read } = await open({ loot: [] });
    expect(read('empty')).toBe('Nothing in the loot.');
    await click('seller', 1);
    expect(read('empty')).toBe('Brann carries nothing.');
    expect(read('deal')).toBeUndefined();
  });
});
