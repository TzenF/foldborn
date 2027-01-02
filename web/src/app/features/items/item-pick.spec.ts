import { type MagicItem, readyMagic } from '@rules/magic';
import { MAGIC } from '@rules/magic-list';
import { byId } from '../../testing/page';
import { show } from '../../testing/show';
import { ItemPick } from './item-pick';
import type { Put } from './item-put';

const ENGLISH = readyMagic(MAGIC, 'en');
const FRENCH = readyMagic(MAGIC, 'fr').sort((a, b) => a.name.localeCompare(b.name, 'fr'));

describe('ItemPick', () => {
  /** Shows a list, and keeps what was taken from it. */
  async function open(
    items: readonly MagicItem[],
    inputs: Record<string, unknown> = {},
    language: 'en' | 'fr' = 'en',
  ) {
    const all = { items, place: 'loot', isReady: true, ...inputs };
    const page = await show(ItemPick, all, { language });
    const taken: Put[] = [];
    page.fixture.componentInstance.taken.subscribe((put) => taken.push(put));
    /** Presses a key on an element. */
    const press = (target: Element, key: string) => {
      target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
      page.fixture.detectChanges();
    };
    return { ...page, taken, press };
  }

  it('finds an item by its French or its English name, without accents nor capitals', async () => {
    const { root, write, read, list } = await open(FRENCH, {}, 'fr');
    expect(read('found')).toBe('258 objets sur 258');
    await write('search-items', 'CAPE');
    expect(list('magic-item').some((one) => one.startsWith('Cape de protection'))).toBe(true);
    await write('search-items', 'cloak of prot');
    expect(list('magic-item')).toHaveLength(1);
    expect(byId(root, 'magic-item').textContent).toContain('Cloak of Protection');
    expect(read('shown-item')).toBe('Cape de protection');
  });

  it('filters by kind and by rarity, and says what the filters leave out', async () => {
    const { choose, write, read, list, click } = await open(ENGLISH);
    await choose('item-kind', 'Ring');
    const rings = list('magic-item').length;
    expect(rings).toBeGreaterThan(10);
    await choose('item-rarity', 'Uncommon');
    expect(list('magic-item').length).toBeLessThan(rings);
    await write('search-items', 'cloak of protection');
    expect(read('none')).toBe('No item has this name.');
    expect(read('left')).toContain('1 more outside these filters');
    await click('show-more');
    expect(read('shown-item')).toBe('Cloak of Protection');
  });

  it('offers to invent what nobody knows', async () => {
    const { root, write, read } = await open(ENGLISH);
    await write('search-items', 'Anselm’s lamp');
    expect(read('invent-it')).toBe('Invent “Anselm’s lamp”');
    expect(byId(root, 'invent-it').getAttribute('href')).toContain('tab=invent');
  });

  it('goes through the list with the arrow keys, from the search', async () => {
    const { root, press, read } = await open(ENGLISH);
    press(byId(root, 'search-items'), 'ArrowDown');
    expect(document.activeElement!.textContent).toContain(ENGLISH[0]!.name);
    press(document.activeElement!, 'ArrowDown');
    press(document.activeElement!, 'ArrowDown');
    expect(read('shown-item')).toContain(ENGLISH[2]!.name);
    expect(document.activeElement!.getAttribute('aria-pressed')).toBe('true');
  });

  it('puts the exact version chosen where it goes, under the name that the players read', async () => {
    const { write, choose, click, read, taken } = await open(ENGLISH);
    await write('search-items', 'Weapon, +1');
    await choose('variant', '+2');
    await choose('base', 'Shortbow');
    const name = read('shown-item')!;
    expect(name).toContain('+2');
    expect(name).toContain('Shortbow');
    await write('seen', 'A black bow');
    await click('put');
    // 4,000 gold for a rare item, and 25 for the bow itself.
    expect(taken[0]!.truth).toMatchObject({
      name,
      seen: 'A black bow',
      revealed: false,
      price: 402_500,
    });
  });

  it('takes it for granted that everyone knows a potion, and a merchant what they sell', async () => {
    const { root, write, give } = await open(ENGLISH);
    const isKnown = () => byId<HTMLInputElement>(root, 'known').checked;
    await write('search-items', 'cloak of protection');
    expect(isKnown()).toBe(false);
    await write('search-items', 'potion of heal');
    expect(isKnown()).toBe(true);
    await write('search-items', 'cloak of protection');
    await give('place', 'shop');
    expect(isKnown()).toBe(true);
    for (const trap of ['potion of poison', 'bag of devouring', 'dust of sneezing']) {
      await write('search-items', trap);
      expect(isKnown()).toBe(false); // it passes for another item
    }
  });

  it('shows a curse in red, and the whole English text one click away', async () => {
    const { write, read, root } = await open(FRENCH, {}, 'fr');
    await write('search-items', 'berserker');
    expect(read('curse')).toBeTruthy();
    expect(byId(root, 'full-text').closest('details')!.open).toBe(false);
    expect(root.querySelector('details [lang="en"]')!.textContent).toMatch(/curse/i);
  });
});
