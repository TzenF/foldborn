import { TestBed } from '@angular/core/testing';
import { GROUNDS, THINGS } from '@rules/elements';
import { byId, type } from '../../testing/page';
import { Palette } from './palette';

describe('Palette', () => {
  /** Opens the palette of a castle, or of another place. */
  function open(place = 'castle') {
    localStorage.setItem('foldborn-language', 'en');
    const fixture = TestBed.createComponent(Palette);
    fixture.componentRef.setInput('place', place);
    const taken = vi.fn();
    fixture.componentInstance.taken.subscribe(taken);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    /** Types in the search field. */
    const search = (word: string) => {
      type(byId<HTMLInputElement>(root, 'search'), word);
      fixture.detectChanges();
    };
    return { fixture, root, search, taken };
  }

  it('offers what suits the place first, and never hides the rest', () => {
    const { root } = open('volcano');
    expect(byId(root, 'first').textContent).toContain('Lava');
    expect(byId(root, 'first').textContent).not.toContain('Throne');
    expect(root.querySelectorAll('[data-testid^="any-"]')).toHaveLength(
      GROUNDS.length + THINGS.length,
    );
  });

  it('gives the element found, whatever the place', () => {
    const { root, search, taken } = open('space');
    search('grass');
    expect(byId(root, 'found').textContent).toContain('3 elements');
    byId(root, 'found-tallGrass').click();
    expect(taken).toHaveBeenCalledExactlyOnceWith('tallGrass');
  });

  it('says so when nothing has this name, and leads back to everything', () => {
    const { fixture, root, search } = open();
    search('unicorn');
    expect(byId(root, 'found').textContent).toContain('No element is called “unicorn”.');
    byId(root, 'show-all').click();
    fixture.detectChanges();
    expect(byId<HTMLInputElement>(root, 'search').value).toBe('');
    expect(byId(root, 'first').textContent).toContain('Throne');
  });

  it('shows which element is in use', () => {
    const { fixture, root } = open();
    fixture.componentRef.setInput('used', 'column');
    fixture.detectChanges();
    expect(byId(root, 'tool-column').getAttribute('aria-pressed')).toBe('true');
    expect(byId(root, 'tool-throne').getAttribute('aria-pressed')).toBe('false');
  });
});
