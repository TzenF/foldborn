import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import type { Campaign } from '@rules/campaign';
import { sceneOf, startFight } from '@rules/fight';
import { Api } from '../../core/api';
import { byId, settle, supportDialogs } from '../../testing/page';
import { BELOW, CRYPT, MILL, MILLER, SKELETON, VILLAGE, WREN } from '../../testing/samples';
import { CampaignPage } from './campaign';

describe('CampaignPage', () => {
  const api = { campaign: vi.fn(), rest: vi.fn() };

  /** Opens the page of the campaign. */
  async function open(part: Partial<Campaign> = {}) {
    supportDialogs();
    localStorage.setItem('foldborn-language', 'en');
    api.campaign.mockResolvedValue({ ...MILL, ...part });
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: Api, useValue: api }],
    });
    const fixture = TestBed.createComponent(CampaignPage);
    fixture.componentRef.setInput('id', 'mill');
    fixture.detectChanges();
    await settle(fixture);
    return fixture.nativeElement as HTMLElement;
  }

  /** Tells whether something is on the page. */
  const has = (root: HTMLElement, id: string) => !!root.querySelector(`[data-testid="${id}"]`);

  it('opens on the chapter being prepared, with its maps', async () => {
    const root = await open();
    expect(root.getAttribute('data-world')).toBe('medieval');
    expect(byId(root, 'chapter-name').textContent).toBe('Below the mill');
    expect(byId(root, 'told').textContent).toContain('The stairs are wet.');
    expect(byId(root, 'chapter').getAttribute('href')).toBe('/campaigns/mill/chapters/below');
    expect(byId(root, 'map').textContent).toContain('Skeleton × 1');
  });

  it('tells the last time when it is summed up', async () => {
    const miller = { ...MILLER, summary: 'They found the trapdoor.' };
    const root = await open({ chapters: [miller, BELOW, VILLAGE] });
    expect(byId(root, 'told').textContent).toContain('Last time: They found the trapdoor.');
    expect(byId(root, 'last-time').getAttribute('href')).toBe(
      '/campaigns/mill/chapters/below/last-time',
    );
  });

  it('shows how the group is doing, and what waits to be given', async () => {
    const loot = [
      { id: 'a', name: 'Ring', hides: '', chapterId: null, heroId: null, quantity: 1 },
      { id: 'b', name: 'Axe', hides: '', chapterId: null, heroId: 'wren', quantity: 1 },
    ];
    const root = await open({ creatures: [WREN, SKELETON], loot });
    expect(byId(root, 'hero').textContent).toContain('24 HP of 38');
    expect(byId(root, 'hero').getAttribute('href')).toBe('/campaigns/mill/heroes/wren');
    expect(byId(root, 'loot').textContent).toContain('1 item to give');
    expect(byId(root, 'loot').getAttribute('href')).toBe('/campaigns/mill/loot');
  });

  it('puts the fight that was left before anything else', async () => {
    expect(has(await open(), 'played')).toBe(false);
    TestBed.resetTestingModule();
    const { creatures } = MILL;
    const { fight } = startFight(sceneOf(CRYPT, creatures), creatures, { p1: 9, p2: 12 });
    const root = await open({ maps: [{ ...CRYPT, fight }] });
    expect(byId(root, 'played').textContent).toContain('The crypt');
    expect(byId(root, 'played').textContent).toContain('Skeleton 1');
    expect(byId(root, 'resume').getAttribute('href')).toBe('/campaigns/mill/maps/crypt/fight');
    expect(root.querySelectorAll('.button-main')).toHaveLength(1);
    expect(has(root, 'chapter')).toBe(true);
  });

  it('offers a rest to the group, but not during a fight', async () => {
    const root = await open();
    expect(byId(root, 'short-rest').getAttribute('href')).toBe('/campaigns/mill/rest/short');
    expect(byId(root, 'long-rest').getAttribute('href')).toBe('/campaigns/mill/rest/long');
    TestBed.resetTestingModule();
    const { creatures } = MILL;
    const { fight } = startFight(sceneOf(CRYPT, creatures), creatures, { p1: 9, p2: 12 });
    expect(has(await open({ maps: [{ ...CRYPT, fight }] }), 'long-rest')).toBe(false);
  });

  it('says where to start when nothing is prepared', async () => {
    const root = await open({ chapters: [], maps: [], creatures: [] });
    expect(byId(root, 'story').getAttribute('href')).toBe('/campaigns/mill/story');
    expect(byId(root, 'new-map').getAttribute('href')).toBe('/campaigns/mill/maps/new');
    expect(byId(root, 'add-hero').getAttribute('href')).toBe('/campaigns/mill/players');
    expect(has(root, 'map')).toBe(false);
  });

  it('shows two maps at most, and leads to the others', async () => {
    const maps = ['a', 'b', 'c'].map((id) => ({ ...CRYPT, id }));
    const root = await open({ chapters: [], maps });
    expect(root.querySelectorAll('[data-testid="map"]')).toHaveLength(2);
    expect(byId(root, 'all-maps').textContent).toContain('See the 3 maps');
  });
});
