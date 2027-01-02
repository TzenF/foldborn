import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Api } from '../../core/api';
import { fakeInvitations } from '../../testing/invitation';
import { byId, settle } from '../../testing/page';
import { BELOW, CRYPT, LETTER, MILL, MILLER } from '../../testing/samples';
import { MapTale } from './map-tale';

describe('MapTale', () => {
  it('reads the chapter the reader comes from, leads to its other maps, and can change', () => {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: Api, useValue: {} }],
    });
    const fixture = TestBed.createComponent(MapTale);
    const tower = { ...CRYPT, id: 'tower', name: 'The tower' };
    fixture.componentRef.setInput('mapId', 'crypt');
    fixture.componentRef.setInput('campaign', { ...MILL, maps: [CRYPT, tower] });
    fixture.componentRef.setInput('from', { map: 'crypt' });
    fixture.componentRef.setInput('chapters', [
      MILLER,
      { ...BELOW, mapIds: ['crypt', 'thrown-away', 'tower'] },
    ]);
    fixture.componentRef.setInput('first', 'below');
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    expect(root.querySelector('h2')!.textContent).toBe('Below the mill');
    expect(root.textContent).toContain('Three skeletons sleep.');
    expect(root.querySelector('textarea')).toBeNull();
    const others = root.querySelectorAll('[data-testid="other-map"]');
    expect([...others].map((link) => link.getAttribute('href'))).toEqual([
      '/campaigns/mill/maps/tower?chapter=below',
    ]);
    byId(root, 'face').click();
    fixture.detectChanges();
    expect(byId(root, 'portrait').textContent).toBe('Brann');
    expect(root.textContent).not.toContain('Three skeletons sleep.');
    expect(byId(root, 'portrait-sheet').getAttribute('href')).toBe(
      '/campaigns/mill/heroes/brann?map=crypt&chapter=below&who=brann',
    );
    byId(root, 'close-portrait').click();
    fixture.detectChanges();
    expect(root.textContent).toContain('Three skeletons sleep.');
    const which = byId<HTMLSelectElement>(root, 'which');
    which.value = 'miller';
    which.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(root.querySelector('h2')!.textContent).toBe('The miller is gone');
    expect(root.querySelector('[data-testid="other-map"]')).toBeNull();
  });

  it('ticks the clues and shows a letter beside the map', async () => {
    localStorage.setItem('foldborn-language', 'en');
    const rope = { id: 'rope', text: 'The rope is cut.', found: false, foundIn: null };
    const kept = { id: 'below', clues: [{ ...rope, found: true, foundIn: 'below' }], handouts: [] };
    const api = { ...fakeInvitations(), findClue: vi.fn(async () => kept) };
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: Api, useValue: api }],
    });
    const fixture = TestBed.createComponent(MapTale);
    const below = { ...BELOW, clues: [rope], handouts: [LETTER] };
    fixture.componentRef.setInput('mapId', 'crypt');
    fixture.componentRef.setInput('campaign', { ...MILL, chapters: [below] });
    fixture.componentRef.setInput('chapters', [below]);
    const saved = vi.fn();
    fixture.componentInstance.saved.subscribe(saved);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    const click = async (id: string) => {
      byId(root, id).click();
      await settle(fixture);
    };
    await click('part-clues');
    await click('clue');
    expect(api.findClue).toHaveBeenCalledExactlyOnceWith('rope', true, 'below');
    expect(saved).toHaveBeenCalledExactlyOnceWith(kept);
    await click('part-handouts');
    await click('show');
    expect(api.show).toHaveBeenCalledExactlyOnceWith({ handoutId: 'letter' });
    expect(byId(root, 'shown').textContent).toContain('Do not go down.');
    await click('withdraw');
    expect(root.querySelector('[data-testid="shown"]')).toBeNull();
  });
});
