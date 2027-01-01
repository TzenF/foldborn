import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Api } from '../../core/api';
import { GROUP, abbey, foe } from '../../testing/fight';
import { byId, settle } from '../../testing/page';
import { NewFoePage } from './new-foe';

describe('NewFoePage', () => {
  const api = { campaign: vi.fn(), campaigns: vi.fn() };
  const ABBEY = abbey(...GROUP.map(({ id }) => id));
  const OTHER = { ...ABBEY, id: 'nights', name: 'Forty Nights', creatures: [foe('wolf', 'Wolf')] };

  /** Opens the page from a place of the campaign. */
  async function open(inputs: Record<string, string> = {}) {
    localStorage.setItem('foldborn-language', 'en');
    api.campaign.mockImplementation(async (id: string) => (id === 'mill' ? ABBEY : OTHER));
    api.campaigns.mockResolvedValue([ABBEY, OTHER]);
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: Api, useValue: api }],
    });
    const fixture = TestBed.createComponent(NewFoePage);
    for (const [name, value] of Object.entries({ id: 'mill', ...inputs }))
      fixture.componentRef.setInput(name, value);
    fixture.detectChanges();
    await import('@rules/monster-list');
    await settle(fixture);
    await settle(fixture);
    const root: HTMLElement = fixture.nativeElement;
    return { fixture, root, back: () => byId(root, 'back').getAttribute('href') };
  }

  it('is for a map, and leads back to it', async () => {
    const { root, back } = await open({ map: 'crypt', chapter: 'below' });
    expect(document.title).toBe('Add an enemy | The Black Mill');
    expect(byId(root, 'for').textContent).toContain('For the map “The crypt”');
    expect(back()).toBe('/campaigns/mill/maps/crypt?chapter=below');
    expect(byId(root, 'tab-ready').getAttribute('aria-current')).toBe('page');
    expect(root.querySelector('app-foe-view')).not.toBeNull();
    expect(root.querySelector('app-forecast')).not.toBeNull();
  });

  it('is for the whole campaign from the characters, without a gauge', async () => {
    const { root, back } = await open();
    expect(byId(root, 'for').textContent).toContain('For “The Black Mill”');
    expect(back()).toBe('/campaigns/mill/people');
    expect(root.querySelector('app-forecast')).toBeNull();
  });

  it('copies an enemy of any campaign, this one first', async () => {
    const { root } = await open({ tab: 'copy' });
    const names = [...root.querySelectorAll('[data-testid="model"] .name')].map((one) =>
      one.textContent!.replace(/\s+/gu, ' ').trim(),
    );
    expect(names).toEqual([
      'GhoulThe Black Mill',
      'OgreThe Black Mill',
      'WreckerThe Black Mill',
      'WolfForty Nights',
    ]);
    expect(root.querySelector('[data-testid="kind"]')).toBeNull();
  });

  it('keeps the name that was searched in vain', async () => {
    const { root } = await open({ tab: 'invent', name: 'Tide Snake' });
    expect(byId<HTMLInputElement>(root, 'name').value).toBe('Tide Snake');
  });

  it('says so when the campaign is not there', async () => {
    api.campaign.mockRejectedValue(new Error('down'));
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: Api, useValue: api }],
    });
    const fixture = TestBed.createComponent(NewFoePage);
    fixture.componentRef.setInput('id', 'mill');
    fixture.detectChanges();
    await settle(fixture);
    expect(fixture.nativeElement.querySelector('app-problem')).not.toBeNull();
  });
});
