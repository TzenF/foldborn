import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import type { CampaignSummary } from '@rules/campaign';
import { Api } from '../../core/api';
import { byId } from '../../testing/page';
import { Home } from './home';

const SUMMARY: CampaignSummary = {
  id: 'mill',
  name: 'The Black Mill',
  universe: 'Knights and stations. Nobody sleeps.',
  world: 'space',
  imageId: null,
  useImage: false,
  ready: true,
  mapCount: 2,
  heroCount: 4,
  updatedAt: '2026-12-20T20:00:00Z',
};

describe('Home', () => {
  const api = { campaigns: vi.fn(), trash: vi.fn() };

  /** Opens the page once the campaigns have answered. */
  async function open(campaigns: CampaignSummary[], thrown: unknown[] = []) {
    api.campaigns.mockResolvedValue(campaigns);
    api.trash.mockResolvedValue(thrown);
    return show();
  }

  /** Shows the page and waits for the server. */
  async function show() {
    localStorage.setItem('foldborn-language', 'en');
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: Api, useValue: api }],
    });
    const fixture = TestBed.createComponent(Home);
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('shows one door per campaign, open on its landscape', async () => {
    const root = await open([SUMMARY]);
    const door = byId<HTMLAnchorElement>(root, 'campaign');
    expect(door.getAttribute('href')).toBe('/campaigns/mill');
    expect(door.textContent).toContain('The Black Mill');
    expect(door.textContent).toContain('Knights and stations');
    expect(door.querySelector('image')!.getAttribute('href')).toBe('/worlds/space.svg');
  });

  it('continues a creation where it stopped', async () => {
    const root = await open([{ ...SUMMARY, ready: false }]);
    expect(byId(root, 'campaign').getAttribute('href')).toBe('/campaigns/mill/players');
  });

  it('leads to the trash, even when no campaign is left', async () => {
    const root = await open([], [{}, {}]);
    expect(byId(root, 'trash').textContent).toContain('2 items');
  });

  it('says when the server does not answer', async () => {
    api.campaigns.mockRejectedValue(new Error('down'));
    const root = await show();
    expect(byId(root, 'problem')).not.toBeNull();
  });

  it('goes on with the campaign opened last, without going down to the doors', async () => {
    localStorage.setItem('foldborn-campaign', 'abyss');
    const root = await open([SUMMARY, { ...SUMMARY, id: 'abyss', name: 'The Copper Abyss' }]);
    expect(byId(root, 'resume').textContent).toContain('Go on with “The Copper Abyss”');
    expect(byId(root, 'resume').getAttribute('href')).toBe('/campaigns/abyss');
    expect(byId(root, 'below').textContent).toContain('Your 2 campaigns');
    localStorage.removeItem('foldborn-campaign');
  });

  it('only offers to create when there is nothing yet', async () => {
    const root = await open([]);
    expect(root.querySelector('[data-testid="resume"]')).toBeNull();
    expect(root.querySelector('[data-testid="below"]')).toBeNull();
    expect(byId(root, 'new-campaign').getAttribute('href')).toBe('/new');
  });
});
