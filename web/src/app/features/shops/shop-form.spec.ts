import { HttpErrorResponse } from '@angular/common/http';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Api } from '../../core/api';
import { byId, settle, type } from '../../testing/page';
import { INN, MILL, MIRA } from '../../testing/samples';
import { MagicItems } from '../items/magic-items';
import { ShopFormPage } from './shop-form';

/** Where the page leads. */
@Component({ template: '<p>The shop</p>' })
class Elsewhere {}

const OTTO = { ...MIRA, id: 'otto', name: 'Otto' };

describe('ShopFormPage', () => {
  /** Opens the form at an address, the way the reader does. */
  async function open(path = 'new', part: object = {}, language = 'en') {
    localStorage.setItem('foldborn-language', language);
    const api = {
      campaign: vi.fn(async () => ({
        ...MILL,
        creatures: [...MILL.creatures, MIRA, OTTO],
        shops: [INN],
        ...part,
      })),
      addShop: vi.fn<Api['addShop']>(async (_, content) => ({
        ...content,
        id: 'forge',
        version: 1,
      })),
      saveShop: vi.fn<Api['saveShop']>(async () => ({ version: 4 })),
      throwAway: vi.fn(async () => undefined),
    };
    TestBed.configureTestingModule({
      providers: [
        provideRouter(
          [
            { path: 'campaigns/:id/shops/new', component: ShopFormPage },
            { path: 'campaigns/:id/shops/:shopId/change', component: ShopFormPage },
            { path: '**', component: Elsewhere },
          ],
          withComponentInputBinding(),
        ),
        { provide: Api, useValue: api },
      ],
    });
    await TestBed.inject(MagicItems).loaded;
    const harness = await RouterTestingHarness.create(`/campaigns/mill/shops/${path}`);
    const { fixture } = harness;
    await settle(fixture);
    const root = harness.routeNativeElement!;
    const all = (id: string) => [
      ...root.querySelectorAll<HTMLInputElement>(`[data-testid="${id}"]`),
    ];
    /** Waits for the page to follow. */
    const wait = async () => {
      await settle(fixture);
      await settle(fixture);
    };
    return {
      api,
      root,
      wait,
      page: harness.routeDebugElement!.componentInstance as ShopFormPage,
      router: TestBed.inject(Router),
      click: async (id: string, at = 0) => {
        all(id)[at]!.click();
        await wait();
      },
      /** Types in a field. */
      write: async (id: string, value: string, at = 0) => {
        type(all(id)[at]!, value);
        await wait();
      },
      /** Writes something else to sell, then presses Enter. */
      add: async (name: string) => {
        type(byId<HTMLInputElement>(root, 'another'), name);
        byId(root, 'another')
          .closest('form')!
          .dispatchEvent(new Event('submit', { cancelable: true }));
        await wait();
      },
      names: () => all('ware').map((ware) => ware.querySelector('strong')!.textContent!.trim()),
      values: (id: string) => all(id).map(({ value }) => value),
    };
  }

  it('makes a shop from a ready stock, with the prices of the rules', async () => {
    const { api, click, write, root, router, names, values } = await open('new?map=crypt');
    await write('shop-name', ' The forge ');
    await click('stock-forge');
    expect(names().length).toBeGreaterThan(5);
    const at = names().indexOf('Longsword');
    expect(values('ware-price')[at]).toBe('15 gold');
    expect(byId(root, 'count').textContent).toBe(`${names().length} items`);
    const keeper = byId<HTMLSelectElement>(root, 'keeper');
    expect([...keeper.options].map(({ text, disabled }) => [text.trim(), disabled])).toEqual([
      ['Nobody in particular', false],
      ['Mira (already keeps a shop)', true],
      ['Otto', false],
    ]);
    keeper.value = 'otto';
    keeper.dispatchEvent(new Event('change'));
    await click('keep-shop');
    const [campaign, content] = api.addShop.mock.calls[0]!;
    expect(campaign).toBe('mill');
    expect(content).toMatchObject({ name: 'The forge', keeperId: 'otto' });
    expect(content.wares[at]).toMatchObject({ name: 'Longsword', price: 1500, quantity: null });
    expect(router.url).toBe('/campaigns/mill/shops/forge?map=crypt');
  });

  it('gives back the list that a stock replaced', async () => {
    const { click, names, add, root } = await open();
    await add('A locket');
    await click('stock-general');
    expect(names()).not.toContain('A locket');
    await click('undo-stock');
    expect(names()).toEqual(['A locket']);
    expect(root.querySelector('[data-testid="undo-stock"]')).toBeNull();
  });

  it('finds the price of what is typed, and leaves it empty for the rest', async () => {
    const { add, names, values } = await open('new', {}, 'fr');
    await add('arc court');
    await add('3 cordes');
    await add('La clé du moulin');
    await add('cape de protection');
    expect(names()).toEqual([
      'Arc court',
      'Corde, 15 mètres',
      'La clé du moulin',
      'Cape de protection',
    ]);
    expect(values('ware-price')).toEqual(['25 or', '1 or', '', '400 or']);
    expect(values('ware-quantity')).toEqual(['', '3', '', '']);
  });

  it('reads the prices the way people write them, and says when it cannot', async () => {
    const { add, write, values, root, click } = await open();
    await write('shop-name', 'The inn');
    await add('A locket');
    await write('ware-price', '5 silver');
    expect(values('ware-price')).toEqual(['5 silver']);
    await write('ware-price', '12');
    expect(values('ware-price')).toEqual(['12 gold']);
    await write('ware-price', 'a goat');
    expect(byId(root, 'bad-price').textContent).toContain('12 gold');
    expect(byId<HTMLButtonElement>(root, 'keep-shop').disabled).toBe(true);
    await write('ware-price', '');
    expect(root.querySelector('[data-testid="bad-price"]')).toBeNull();
    await click('take-out');
    expect(values('ware-price')).toEqual([]);
  });

  it('puts a magic item in the shop, without losing what was being written', async () => {
    const { click, write, names, values, root, router } = await open();
    await write('shop-name', 'The inn');
    await click('choose-magic');
    expect(router.url).toContain('tab=ready');
    await write('search-items', 'cloak of protection');
    await click('put');
    expect(byId<HTMLInputElement>(root, 'shop-name').value).toBe('The inn');
    expect(names()).toEqual(['Cloak of Protection']);
    expect(values('ware-price')).toEqual(['400 gold']);
    expect(values('ware-quantity')).toEqual(['1']);
    await click('choose-magic');
    await click('back-to-shop');
    expect(names()).toHaveLength(1);
  });

  it('changes a shop, and says when another window was faster', async () => {
    const { api, root, write, click, router, names } = await open('inn/change');
    expect(names()).toEqual(['A grey cloak', 'Potion', 'Rope']);
    expect(root.textContent).toContain('For you alone: Cloak of Protection.');
    await write('ware-quantity', '4', 1);
    api.saveShop.mockRejectedValueOnce(new HttpErrorResponse({ status: 409 }));
    await click('keep-shop');
    expect(byId(root, 'problem').textContent).toContain('changed in another window');
    await click('keep-shop');
    const [id, version, content] = api.saveShop.mock.lastCall!;
    expect([id, version]).toEqual(['inn', 3]);
    expect(content.wares.map(({ quantity }) => quantity)).toEqual([1, 4, null]);
    expect(router.url).toBe('/campaigns/mill/shops/inn');
  });

  it('says when the keeper already has another shop', async () => {
    const { api, root, write, click } = await open();
    await write('shop-name', 'The inn');
    api.addShop.mockRejectedValueOnce(
      new HttpErrorResponse({ status: 400, error: { message: 'keeper-taken' } }),
    );
    await click('keep-shop');
    expect(byId(root, 'problem').textContent).toContain('already keeps another shop');
  });

  it('puts the shop in the trash once the reader agrees', async () => {
    const { api, click, router } = await open('inn/change');
    const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false);
    await click('remove-shop');
    expect(api.throwAway).not.toHaveBeenCalled();
    confirm.mockReturnValueOnce(true);
    await click('remove-shop');
    expect(api.throwAway).toHaveBeenCalledExactlyOnceWith('shops', 'inn');
    expect(router.url).toBe('/campaigns/mill/loot');
  });

  it('asks before losing what was written, and only then', async () => {
    const { page, write } = await open('inn/change');
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    expect(await page.canLeave()).toBe(true);
    expect(confirm).not.toHaveBeenCalled();
    await write('shop-name', 'The old inn');
    expect(await page.canLeave()).toBe(false);
  });

  it('offers neither stocks nor prices in a campaign without the rules', async () => {
    const { root, add, values } = await open('new', { hidden: ['items'] });
    expect(root.querySelector('[data-testid="stock-forge"]')).toBeNull();
    expect(byId(root, 'no-stocks').textContent).toContain('write what the shop sells');
    await add('Shortbow');
    expect(values('ware-price')).toEqual(['']);
  });
});
