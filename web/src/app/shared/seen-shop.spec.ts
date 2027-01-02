import { seenShop } from '@rules/market';
import { INN, MIRA, TRUTH } from '../testing/samples';
import { show } from '../testing/show';
import { SeenInstead, insteadOf } from './seen-instead';
import { SeenShopView } from './seen-shop';

describe('SeenShopView', () => {
  it('shows what is sold, for how much, and what is sold out', async () => {
    const { read, list, root } = await show(SeenShopView, { shop: seenShop(INN, MIRA) });
    expect(read('seen-shop')).toBe('The Mill inn');
    expect(root.textContent).toContain('Kept by Mira');
    expect(list('seen-ware').sort()).toEqual([
      'A grey cloak 1 left 400 gold',
      'Potion sold out 50 gold',
      'Rope 1 gold',
    ]);
    expect(root.querySelectorAll('button, a, input')).toHaveLength(0);
    expect(root.innerHTML).not.toContain(TRUTH.name);
  });

  it('tells the players to ask when there is no price, and can have no keeper', async () => {
    const wares = [{ ...INN.wares[0]!, price: null }];
    const { list, root } = await show(SeenShopView, {
      shop: seenShop({ ...INN, keeperId: null, wares }, null),
    });
    expect(list('seen-ware')).toEqual(['Rope ask for it']);
    expect(root.querySelector('app-creature-token')).toBeNull();
  });
});

describe('SeenInstead', () => {
  it('covers the map with a letter or a shop, never with the map itself', async () => {
    const shop = { kind: 'shop', shop: seenShop(INN, MIRA) } as const;
    const { read, give } = await show(SeenInstead, { what: shop });
    expect(read('seen-shop')).toBe('The Mill inn');
    await give('what', { kind: 'handout', handout: { text: 'Run.', imageId: null } });
    expect(read('shown-letter')).toBe('Run.');
    expect(insteadOf(shop)).toBe(shop);
    expect(insteadOf(null)).toBeNull();
    expect(insteadOf({ kind: 'waiting', campaign: {} as never })).toBeNull();
  });
});
