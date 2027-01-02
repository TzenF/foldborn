import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import type { TrashItem } from '@rules/campaign';
import { Api } from '../../core/api';
import { byId } from '../../testing/page';
import { BELOW, BRANN, CRYPT, INN, MILL } from '../../testing/samples';
import { TrashPage } from './trash';

const ITEMS: TrashItem[] = [
  { ...MILL, kind: 'campaigns', daysLeft: 26, heroCount: 3, mapCount: 1 },
  { ...CRYPT, kind: 'maps', daysLeft: 12, campaign: 'The Copper Abyss' },
  { ...BRANN, kind: 'creatures', daysLeft: 1, campaign: 'The Copper Abyss' },
  { ...BELOW, kind: 'chapters', daysLeft: 30, campaign: 'The Copper Abyss' },
  { ...INN, kind: 'shops', daysLeft: 30, campaign: 'The Copper Abyss' },
];

describe('TrashPage', () => {
  it('says what each thing holds and how long it stays, then gives it back', async () => {
    localStorage.setItem('foldborn-language', 'en');
    const api = { trash: vi.fn().mockResolvedValue(ITEMS), restore: vi.fn() };
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: Api, useValue: api }],
    });
    const fixture = TestBed.createComponent(TrashPage);
    await fixture.whenStable();
    fixture.detectChanges();
    const root: HTMLElement = fixture.nativeElement;
    const texts = [...root.querySelectorAll('[data-testid="item"]')].map(
      (item) => item.textContent,
    );
    expect(texts[0]).toContain('with 3 players and 1 map');
    expect(texts[1]).toContain('A map of The Copper Abyss');
    expect(texts[2]).toContain('with their sheet');
    expect(texts[2]).toContain('1 day');
    expect(texts[3]).toContain('A chapter of The Copper Abyss');
    expect(texts[4]).toContain('Shop, from “The Copper Abyss”');
    api.trash.mockResolvedValue(ITEMS.slice(1));
    byId(root, 'restore').click();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(api.restore).toHaveBeenCalledWith('campaigns', 'mill');
    expect(root.querySelectorAll('[data-testid="item"]')).toHaveLength(4);
  });
});
