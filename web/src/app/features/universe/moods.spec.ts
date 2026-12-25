import { TestBed } from '@angular/core/testing';
import { READY, type World } from '@rules/worlds';
import { byId } from '../../testing/page';
import { Moods } from './moods';

describe('Moods', () => {
  /** Opens the choice of a mood. */
  function open(start: World) {
    localStorage.setItem('foldborn-language', 'en');
    const fixture = TestBed.createComponent(Moods);
    fixture.componentRef.setInput('start', start);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    const taken = vi.fn();
    fixture.componentInstance.taken.subscribe(taken);
    /** Clicks an element and lets the page follow. */
    const click = (id: string) => {
      byId(root, id).click();
      fixture.detectChanges();
    };
    return { root, taken, click };
  }

  it('offers twenty ready-made moods and wears the one chosen at once', () => {
    const { root, click, taken } = open('medieval');
    expect(root.querySelectorAll('.ready button')).toHaveLength(20);
    click(`ready-${READY.sandPalace}`);
    expect(root.getAttribute('data-world')).toBe(READY.sandPalace);
    expect(taken).not.toHaveBeenCalled();
    click('take');
    expect(taken).toHaveBeenCalledWith(READY.sandPalace);
  });

  it('changes one part and keeps the two others', () => {
    const { root, click } = open(READY.sandPalace);
    click('light-2');
    expect(root.getAttribute('data-world')).toBe('desert-palace-night');
    click('place-4');
    expect(root.getAttribute('data-world')).toBe('sea-palace-night');
    expect(root.querySelector('aside strong')!.textContent).toBe('Yours');
  });
});
