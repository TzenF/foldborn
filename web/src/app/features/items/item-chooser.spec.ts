import { Component } from '@angular/core';
import { Router, provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { TestBed } from '@angular/core/testing';
import type { NewChoice, OwnChoice } from '@rules/choices';
import { EMPTY_MAGIC } from '@rules/magic';
import { Api } from '../../core/api';
import { FoundPlace } from '../../core/found-place';
import { byId, settle, type } from '../../testing/page';
import { MILL, THING, TRUTH } from '../../testing/samples';
import { LootItemsPage } from './loot-items';
import { MagicItems } from './magic-items';

const LAMP: OwnChoice = {
  id: 'lamp',
  kind: 'item',
  content: { ...EMPTY_MAGIC, name: 'Anselm’s lamp', about: 'It burns without oil.', price: 5000 },
};

/** Where the page leads back. */
@Component({ template: '<p>The loot</p>' })
class Elsewhere {}

describe('LootItemsPage', () => {
  /** Opens the page at an address, the way the reader does. */
  async function open(query = '', part: object = {}) {
    localStorage.setItem('foldborn-language', 'en');
    const api = {
      campaign: vi.fn(async () => ({ ...MILL, choices: [LAMP], ...part })),
      addLoot: vi.fn<Api['addLoot']>(async () => ({ loot: [THING], purse: MILL.purse })),
      addChoice: vi.fn(async (choice: NewChoice) => ({ ...choice, id: 'new' })),
      writeChoice: vi.fn(async (id: string, choice: NewChoice) => ({ ...choice, id })),
      dropChoice: vi.fn(async () => undefined),
    };
    TestBed.configureTestingModule({
      providers: [
        provideRouter(
          [
            { path: 'campaigns/:id/loot/items', component: LootItemsPage },
            { path: '**', component: Elsewhere },
          ],
          withComponentInputBinding(),
        ),
        { provide: Api, useValue: api },
      ],
    });
    await TestBed.inject(MagicItems).loaded;
    const harness = await RouterTestingHarness.create(`/campaigns/mill/loot/items${query}`);
    const { fixture } = harness;
    await settle(fixture);
    const root = harness.routeNativeElement!;
    return {
      api,
      root,
      page: harness.routeDebugElement!.componentInstance as LootItemsPage,
      router: TestBed.inject(Router),
      place: TestBed.inject(FoundPlace),
      /** Clicks an element and waits for the page to follow. */
      click: async (id: string) => {
        byId(root, id).click();
        await settle(fixture);
        await settle(fixture);
      },
      /** Types in a field. */
      write: async (id: string, value: string) => {
        type(byId<HTMLInputElement>(root, id), value);
        await settle(fixture);
      },
      /** Tells whether something is on the page. */
      has: (id: string) => !!root.querySelector(`[data-testid="${id}"]`),
    };
  }

  it('puts an item of the rules in the loot under a vague name, then goes back there', async () => {
    const { api, click, write, router, place } = await open('?map=crypt');
    await write('search-items', 'cloak of protection');
    await click('put');
    const sent = api.addLoot.mock.calls[0]![1];
    expect(sent).toMatchObject({ quantity: 1, chapterId: null });
    expect(sent.truth).toMatchObject({ name: TRUTH.name, revealed: false, attunement: true });
    expect(sent.name).toBe(sent.truth!.seen);
    expect(sent.name).not.toContain('Protection');
    expect(router.url).toBe('/campaigns/mill/loot?map=crypt');
    expect(place.added()).toBe(sent.name);
  });

  it('invents an item with only a name, and shows it ready to be put', async () => {
    const { api, root, click, write, router } = await open('?tab=invent');
    expect(byId<HTMLButtonElement>(root, 'keep-item').disabled).toBe(true);
    await write('name', ' The lamp of the drowned ');
    await click('keep-item');
    expect(api.addChoice).toHaveBeenCalledExactlyOnceWith({
      kind: 'item',
      content: { ...EMPTY_MAGIC, name: 'The lamp of the drowned' },
    });
    expect(router.url).toContain('tab=mine&item=new');
    expect(byId(root, 'shown-item').textContent).toBe('The lamp of the drowned');
    await click('put');
    expect(api.addLoot).toHaveBeenCalledOnce();
  });

  it('starts from the name searched in vain, and from a copy of an item of the rules', async () => {
    const { root, click, write } = await open('?tab=invent&name=Old%20cloak');
    const value = (id: string) => byId<HTMLInputElement>(root, id).value;
    expect(value('name')).toBe('Old cloak');
    await click('start-from');
    await write('start', 'cloak of PROTECTION');
    expect(value('name')).toBe('Old cloak');
    expect(value('about')).toContain('Armor Class');
    expect(value('price-gp')).toBe('400');
    expect(byId<HTMLInputElement>(root, 'attunement').checked).toBe(true);
  });

  it('follows the price of the rules until the reader writes another one', async () => {
    const { root, click, write } = await open('?tab=invent');
    const rarity = byId<HTMLSelectElement>(root, 'rarity');
    /** Chooses a rarity. */
    const choose = async (value: string) => {
      rarity.value = value;
      rarity.dispatchEvent(new Event('change'));
      await click('name');
    };
    const price = () => byId<HTMLInputElement>(root, 'price-gp').value;
    await choose('rare');
    expect(price()).toBe('4000');
    await click('once');
    expect(price()).toBe('2000');
    await write('price-gp', '15');
    await choose('common');
    expect(price()).toBe('15');
  });

  it('corrects what the reader invented, deletes it, and can undo that', async () => {
    const { api, root, click, write, has } = await open('?tab=mine');
    expect(byId(root, 'shown-item').textContent).toBe('Anselm’s lamp');
    await click('correct-item');
    expect(byId<HTMLInputElement>(root, 'name').value).toBe('Anselm’s lamp');
    await write('hides', 'It lies about the way.');
    await click('keep-item');
    expect(api.writeChoice).toHaveBeenCalledExactlyOnceWith('lamp', {
      kind: 'item',
      content: { ...LAMP.content, hides: 'It lies about the way.' },
    });
    await click('remove-item');
    expect(api.dropChoice).toHaveBeenCalledExactlyOnceWith('lamp');
    expect(has('magic-item')).toBe(false);
    await click('undo-item');
    expect(has('magic-item')).toBe(true);
  });

  it('asks before losing what was written', async () => {
    const { write, click, root, page } = await open('?tab=invent');
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    expect(await page.canLeave()).toBe(true);
    await write('name', 'A lamp');
    await click('tab-ready');
    expect(await page.canLeave()).toBe(false);
    expect(confirm).toHaveBeenCalledOnce();
    await click('tab-invent');
    expect(byId<HTMLInputElement>(root, 'name').value).toBe('A lamp');
  });

  it('only offers the items of the reader in a campaign without those of the rules', async () => {
    const { has, root } = await open('', { hidden: ['items'] });
    expect(has('tab-ready')).toBe(false);
    expect(byId(root, 'shown-item').textContent).toBe('Anselm’s lamp');
  });
});
