import { HttpErrorResponse } from '@angular/common/http';
import type { Campaign } from '@rules/campaign';
import { NO_COINS } from '@rules/loot';
import type { Trade } from '@rules/market';
import { Api } from '../../core/api';
import { fakeInvitations } from '../../testing/invitation';
import { byId, supportDialogs } from '../../testing/page';
import { BRANN, INN, MILL, MIRA, THING, WREN } from '../../testing/samples';
import { show } from '../../testing/show';
import { ShopPage } from './shop';

const OPEN: Campaign = {
  ...MILL,
  creatures: [BRANN, WREN, MIRA],
  shops: [INN],
  loot: [THING],
  purse: { coins: { ...NO_COINS, gp: 63, sp: 30 }, share: null },
};
const ROPE: Trade = {
  ...{ kind: 'buy', shopId: 'inn', heroId: 'brann', common: true, name: 'Rope', quantity: 2 },
  ...{ price: 200, coins: { ...NO_COINS, gp: -2 }, wareId: 'rope', item: null, at: 0, loot: null },
};
/** The campaign once Brann has the rope. */
const BOUGHT: Campaign = {
  ...OPEN,
  trade: ROPE,
  purse: { coins: { ...NO_COINS, gp: 61, sp: 30 }, share: null },
};
/** What the server answers when a trade is refused. */
const refusal = (status: number, message = '') =>
  new HttpErrorResponse({ status, error: { message } });

describe('ShopPage', () => {
  /** Opens the inn. */
  async function open(inputs: Record<string, string> = {}, campaign = OPEN) {
    supportDialogs();
    const api = {
      ...fakeInvitations(),
      campaign: vi.fn(async () => campaign),
      buy: vi.fn<Api['buy']>(async () => BOUGHT),
      sell: vi.fn<Api['sell']>(async () => OPEN),
      undoTrade: vi.fn<Api['undoTrade']>(async () => OPEN),
    };
    const page = await show(
      ShopPage,
      { id: 'mill', shopId: 'inn', ...inputs },
      { providers: [{ provide: Api, useValue: api }] },
    );
    return { ...page, api };
  }

  it('buys, says it in one sentence, and can undo it', async () => {
    const { api, click, read } = await open();
    expect(read('last')).toBeUndefined();
    await click('line', 2);
    await click('more');
    await click('buy');
    expect(api.buy).toHaveBeenCalledExactlyOnceWith('inn', {
      ...{ wareId: 'rope', heroId: 'brann', quantity: 2, price: 100, common: true },
    });
    expect(read('last')).toBe('Brann leaves with 2 “Rope”. The common purse paid 2 gold.');
    expect(read('buy')).toBe('Buy for 1 gold');
    await click('undo');
    expect(api.undoTrade).toHaveBeenCalledExactlyOnceWith('mill');
    expect(read('last')).toBeUndefined();
  });

  it('leads the cursor to “Undo” when the purse is empty, then back to the deal', async () => {
    const { api, click, root } = await open();
    const purse = { coins: NO_COINS, share: null };
    api.buy.mockResolvedValueOnce({ ...BOUGHT, creatures: [WREN, MIRA], purse });
    await click('line', 2);
    const held = root.ownerDocument;
    byId(root, 'buy').focus();
    await click('buy');
    expect(held.activeElement).toBe(byId(root, 'undo'));
    await click('undo');
    expect(held.activeElement).toBe(byId(root, 'buy'));
  });

  it('sells on the other tab, from the loot', async () => {
    const { api, click, root } = await open({ tab: 'sell' });
    expect(byId(root, 'tab-sell').getAttribute('aria-current')).toBe('page');
    await click('sell');
    expect(api.sell).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ shopId: 'inn', lootId: 'thing', price: 20_000 }),
    );
  });

  it('says why a trade was refused, and reads the page again', async () => {
    const { api, click, read } = await open();
    await click('line', 2);
    api.buy.mockRejectedValueOnce(refusal(400, 'too-expensive'));
    await click('buy');
    expect(read('refused')).toBe('There is not enough money any more.');
    expect(api.campaign).toHaveBeenCalledTimes(2);
    api.buy.mockRejectedValueOnce(refusal(404));
    await click('buy');
    expect(read('refused')).toContain('not there any more');
    api.buy.mockRejectedValueOnce(refusal(400, 'constructor'));
    await click('buy');
    expect(read('refused')).toContain('not kept');
    api.buy.mockRejectedValueOnce(refusal(0));
    await click('buy');
    expect(read('refused')).toContain('not kept');
    expect(api.campaign).toHaveBeenCalledTimes(4);
    await click('buy');
    expect(read('refused')).toBeUndefined();
  });

  it('shows the shop to the players, then takes it off', async () => {
    const { api, click, read } = await open();
    await click('show-shop');
    expect(api.show).toHaveBeenCalledExactlyOnceWith({ shopId: 'inn' });
    expect(read('show-shop')).toBe('Stop showing');
    await click('show-shop');
    expect(api.withdraw).toHaveBeenCalledOnce();
    expect(read('show-shop')).toBe('Show to the players');
  });

  it('leads back to the loot, or to the map it was opened from', async () => {
    const { root, give } = await open();
    expect(byId(root, 'back').getAttribute('href')).toBe('/campaigns/mill/loot');
    await give('map', 'crypt');
    await give('fight', 'true');
    expect(root.querySelector('[data-testid="back"]')).toBeNull();
    expect(root.querySelector('app-way-back')).not.toBeNull();
    expect(byId(root, 'change-shop').getAttribute('href')).toBe(
      '/campaigns/mill/shops/inn/change?map=crypt&fight=true',
    );
  });

  it('does not tell what was bought in another shop, and says when the shop is gone', async () => {
    const { read, root, give } = await open({}, { ...OPEN, trade: { ...ROPE, shopId: 'forge' } });
    expect(read('last')).toBeUndefined();
    await give('shopId', 'nowhere');
    expect(root.querySelector('app-problem')).not.toBeNull();
  });
});
