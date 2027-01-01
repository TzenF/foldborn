import { TestBed } from '@angular/core/testing';
import { GROUP, abbey } from '../../testing/fight';
import { openPart } from '../../testing/foes';
import { byId } from '../../testing/page';
import { FoePick } from './foe-pick';
import { NewFoeStore } from './new-foe-store';

describe('FoePick', () => {
  /** Opens the list of the rules, in French. */
  async function open(campaign = abbey(...GROUP.map(({ id }) => id))) {
    const page = await openPart(
      FoePick,
      campaign,
      { models: [], isReady: true },
      { language: 'fr' },
    );
    page.fixture.componentRef.setInput('models', TestBed.inject(NewFoeStore).ready());
    page.fixture.detectChanges();
    document.body.append(page.root);
    /** Lists the names shown. */
    const names = () =>
      [...page.root.querySelectorAll('[data-testid="model"] .name > app-marked')].map((one) =>
        one.textContent!.trim(),
      );
    return { ...page, names };
  }

  afterEach(() => document.body.replaceChildren());

  it('stops at the level of the group until the reader asks for more', async () => {
    const { read, set } = await open();
    expect(read('found')).toMatch(/^\d+ monstres sur 330$/u);
    expect(read('found')).not.toContain('330 monstres');
    set('power', 'all');
    expect(read('found')).toContain('330 monstres');
    set('power', '10');
    set('kind', 'dragon');
    expect(read('shown')).toBe('Jeune dragon d’or');
  });

  it('shows every power when no player has a level', async () => {
    const campaign = abbey('ogre');
    const { read } = await open({ ...campaign, creatures: campaign.creatures.slice(4) });
    expect(read('found')).toContain('330 monstres');
  });

  it('finds a monster by either name, whatever the capitals', async () => {
    const { names, set } = await open();
    for (const typed of ['wolf', 'loup', 'LOUP']) {
      set('search-list', typed);
      expect(names(), typed).toContain('Loup sanguinaire');
    }
    set('search-list', 'dire w');
    expect(names()).toEqual(['Loup sanguinaire']);
  });

  it('tells what the filters hide, and shows it', async () => {
    const { click, names, read, set } = await open();
    set('search-list', 'jeune dragon rouge');
    expect(names()).toEqual([]);
    expect(read('left')).toContain('1 de plus hors de ces filtres');
    click('show-more');
    expect(names()).toEqual(['Jeune dragon rouge']);
    expect(read('shown')).toBe('Jeune dragon rouge');
  });

  it('offers to invent what it does not have', async () => {
    const { root, read, set } = await open();
    set('search-list', 'Naufrageur');
    expect(read('none')).toBeDefined();
    const link = byId<HTMLAnchorElement>(root, 'invent-it');
    expect(link.getAttribute('href')).toContain('tab=invent&name=Naufrageur');
  });

  it('is read with the arrow keys, from the search too', async () => {
    const { root, fixture, read, set } = await open();
    set('kind', 'undead');
    /** Presses a key where the cursor is. */
    const press = (key: string) => {
      document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
      fixture.detectChanges();
    };
    byId(root, 'search-list').focus();
    for (const key of ['ArrowDown', 'ArrowDown', 'ArrowDown']) press(key);
    expect(read('shown')).toBe('Goule');
    expect(document.activeElement!.textContent).toContain('Goule');
    expect(root.querySelectorAll('[data-testid="model"][tabindex="0"]')).toHaveLength(1);
    press('Home');
    expect(read('shown')).toBe('Blême');
  });
});
