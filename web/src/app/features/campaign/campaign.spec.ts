import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { sceneOf, startFight } from '@rules/fight';
import { Api } from '../../core/api';
import { byId, settle, supportDialogs, type } from '../../testing/page';
import { CRYPT, MILL, MIRA, SKELETON, WREN } from '../../testing/samples';
import { CampaignPage } from './campaign';

describe('CampaignPage', () => {
  const api = { campaign: vi.fn(), saveCampaign: vi.fn() };

  /** Opens the page of the campaign. */
  async function open(creatures = MILL.creatures, maps = MILL.maps, loot = MILL.loot) {
    supportDialogs();
    localStorage.setItem('foldborn-language', 'en');
    api.campaign.mockResolvedValue({ ...MILL, creatures, maps, loot });
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: Api, useValue: api }],
    });
    const fixture = TestBed.createComponent(CampaignPage);
    fixture.componentRef.setInput('id', 'mill');
    fixture.detectChanges();
    await settle(fixture);
    return { fixture, root: fixture.nativeElement as HTMLElement };
  }

  it('shows the maps with the enemies waiting there, and both sides', async () => {
    const { root } = await open();
    expect(byId(root, 'map').textContent).toContain('Skeleton × 1');
    expect(byId(root, 'hero').textContent).toContain('Brann');
    expect(byId(root, 'foe').textContent).toContain('Skeleton');
    expect(root.getAttribute('data-world')).toBe('medieval');
  });

  it('sums up each player and leads to their sheet', async () => {
    const { root } = await open([WREN, SKELETON]);
    const hero = byId<HTMLAnchorElement>(root, 'hero');
    expect(hero.textContent).toContain('Rogue, level 5');
    expect(hero.textContent).toContain('24 HP of 38, played by Sam');
    expect(hero.getAttribute('href')).toContain('/heroes/wren');
  });

  it('leads to the chapter being prepared, and to the whole story', async () => {
    const { root } = await open();
    const chapter = byId<HTMLAnchorElement>(root, 'chapter');
    expect(chapter.textContent).toContain('Below the mill');
    expect(chapter.textContent).toContain('The stairs are wet.');
    expect(chapter.getAttribute('href')).toBe('/chapters/below');
    expect(byId(root, 'story').textContent).toContain('Open the story');
  });

  it('leads to the loot of the group, and says how much waits there', async () => {
    const loot = [
      { id: 'a', name: 'Ring', hides: '', chapterId: null, heroId: null, quantity: 1 },
      { id: 'b', name: 'Axe', hides: '', chapterId: null, heroId: 'brann', quantity: 1 },
    ];
    const { root } = await open(MILL.creatures, MILL.maps, loot);
    expect(byId(root, 'loot').getAttribute('href')).toBe('/loot');
    expect(byId(root, 'loot').parentElement!.textContent).toContain('1 item to give');
  });

  it('leads to the sheet of an enemy', async () => {
    const { root } = await open();
    expect(byId(root, 'foe').querySelector('a')!.getAttribute('href')).toBe('/foes/skeleton');
  });

  it('offers to go back to the fight that was left', async () => {
    const { creatures } = MILL;
    expect((await open()).root.querySelector('[data-testid="played"]')).toBeNull();
    TestBed.resetTestingModule();
    const { fight } = startFight(sceneOf(CRYPT, creatures), creatures, { p1: 9, p2: 12 });
    const { root } = await open(creatures, [{ ...CRYPT, fight }]);
    expect(byId(root, 'played').textContent).toContain('The crypt');
    expect(byId(root, 'played').textContent).toContain('Skeleton 1');
    expect(byId(root, 'resume').getAttribute('href')).toBe('/maps/crypt/fight');
  });

  it('keeps the neutral characters apart from the enemies', async () => {
    const { root } = await open([SKELETON, MIRA]);
    expect(root.querySelectorAll('[data-testid="foe"]')).toHaveLength(1);
    expect(byId(root, 'other').textContent).toContain('Mira');
    expect(byId(root, 'other').querySelector('a')!.getAttribute('href')).toBe('/foes/mira');
  });

  it('keeps the universe written on the page', async () => {
    api.saveCampaign.mockResolvedValue({ version: 2 });
    const { fixture, root } = await open();
    type(byId(root, 'universe'), 'The key is alive.');
    expect(await fixture.componentInstance.canLeave()).toBe(true);
    expect(api.saveCampaign.mock.lastCall![2]).toMatchObject({
      name: 'The Black Mill',
      universe: 'The key is alive.',
    });
  });

  it('leads to the page of a new map', async () => {
    const { root } = await open();
    expect(byId(root, 'new-map').getAttribute('href')).toBe('/maps/new');
  });
});
