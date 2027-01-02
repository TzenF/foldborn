import { INN, MIRA } from '../../testing/samples';
import { show } from '../../testing/show';
import { ShopsPanel } from './shops-panel';

describe('ShopsPanel', () => {
  it('lists the shops with who keeps them, and leads to each one', async () => {
    const forge = { ...INN, id: 'forge', name: 'Forge', keeperId: null, wares: [] };
    const { root, list } = await show(ShopsPanel, {
      campaignId: 'mill',
      shops: [INN, forge],
      creatures: [MIRA],
      from: { map: 'crypt' },
    });
    expect(list('shop')).toEqual([
      'Forge nothing to sell Open',
      'The Mill inn 3 items to sell Open',
    ]);
    expect(root.querySelectorAll('app-creature-token')).toHaveLength(1);
    const links = [...root.querySelectorAll('a')].map((link) => link.getAttribute('href'));
    expect(links).toEqual([
      '/campaigns/mill/shops/forge?map=crypt',
      '/campaigns/mill/shops/inn?map=crypt',
      '/campaigns/mill/shops/new?map=crypt',
    ]);
  });

  it('says what a shop is for when there is none', async () => {
    const { root } = await show(ShopsPanel, { campaignId: 'mill', shops: [], creatures: [] });
    expect(root.textContent).toContain('Your players buy, the purse follows.');
  });
});
