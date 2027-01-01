import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Api } from '../../core/api';
import { byId, settle, supportDialogs, type } from '../../testing/page';
import { MILL, MIRA, SKELETON, WREN } from '../../testing/samples';
import { PeoplePage } from './people';

describe('PeoplePage', () => {
  const api = { campaign: vi.fn(), addCreature: vi.fn() };

  /** Opens the page with some characters. */
  async function open(creatures = [WREN, SKELETON, MIRA]) {
    supportDialogs();
    localStorage.setItem('foldborn-language', 'en');
    api.campaign.mockResolvedValue({ ...MILL, creatures });
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: Api, useValue: api }],
    });
    const fixture = TestBed.createComponent(PeoplePage);
    fixture.componentRef.setInput('id', 'mill');
    fixture.detectChanges();
    await settle(fixture);
    return { fixture, root: fixture.nativeElement as HTMLElement };
  }

  it('sums up each player and leads to their sheet', async () => {
    const { root } = await open();
    const hero = byId(root, 'hero');
    expect(hero.textContent).toContain('Rogue, level 5');
    expect(hero.textContent).toContain('played by Sam');
    expect(hero.textContent).toContain('24 HP of 38');
    expect(hero.getAttribute('href')).toBe('/campaigns/mill/heroes/wren');
    expect(byId(root, 'add-hero').getAttribute('href')).toBe('/campaigns/mill/players');
    expect(byId(root, 'add-foe').getAttribute('href')).toBe('/campaigns/mill/foes/new');
  });

  it('keeps the enemies apart from those the game master plays', async () => {
    const { root } = await open();
    expect(root.querySelectorAll('[data-testid="foe"]')).toHaveLength(1);
    expect(byId(root, 'foe').getAttribute('href')).toBe('/campaigns/mill/foes/skeleton');
    expect(byId(root, 'other').getAttribute('href')).toBe('/campaigns/mill/foes/mira');
  });

  it('shows someone who was just added', async () => {
    const { fixture, root } = await open([]);
    api.addCreature.mockResolvedValue({ ...MIRA, id: 'new', name: 'Odd' });
    byId(root, 'add-other').click();
    await settle(fixture);
    type(root.querySelector<HTMLInputElement>('dialog input[type="text"]')!, 'Odd');
    root.querySelector('dialog form')!.dispatchEvent(new Event('submit'));
    await settle(fixture);
    expect(byId(root, 'other').textContent).toContain('Odd');
  });
});
