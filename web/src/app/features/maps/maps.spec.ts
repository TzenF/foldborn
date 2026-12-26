import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import type { Campaign } from '@rules/campaign';
import { Api } from '../../core/api';
import { byId, settle, supportDialogs } from '../../testing/page';
import { CRYPT, MILL } from '../../testing/samples';
import { MapsPage } from './maps';

describe('MapsPage', () => {
  const api = { campaign: vi.fn() };

  /** Opens the page of the maps. */
  async function open(part: Partial<Campaign> = {}) {
    supportDialogs();
    localStorage.setItem('foldborn-language', 'en');
    api.campaign.mockResolvedValue({ ...MILL, ...part });
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: Api, useValue: api }],
    });
    const fixture = TestBed.createComponent(MapsPage);
    fixture.componentRef.setInput('id', 'mill');
    fixture.detectChanges();
    await settle(fixture);
    return fixture.nativeElement as HTMLElement;
  }

  it('puts the maps of the next session first, with the enemies waiting there', async () => {
    const root = await open({ maps: [{ ...CRYPT, id: 'inn', name: 'The inn' }, CRYPT] });
    const next = byId(root, 'next');
    expect(next.textContent).toContain('Below the mill');
    expect(next.querySelectorAll('[data-testid="map"]')).toHaveLength(1);
    expect(next.textContent).toContain('Skeleton × 1');
    expect(byId(root, 'others').textContent).toContain('The inn');
    expect(byId(root, 'others').textContent).toContain('In no chapter yet');
    expect(byId(next, 'map').getAttribute('href')).toBe('/campaigns/mill/maps/crypt');
  });

  it('shows them all together when no chapter is written', async () => {
    const root = await open({ chapters: [] });
    expect(root.querySelector('[data-testid="next"]')).toBeNull();
    expect(byId(root, 'others').textContent).not.toContain('In no chapter yet');
  });

  it('leads to a new map, even when there is none', async () => {
    const root = await open({ maps: [] });
    expect(byId(root, 'none').textContent).toContain('Draw a first map');
    expect(byId(root, 'new-map').getAttribute('href')).toBe('/campaigns/mill/maps/new');
  });
});
