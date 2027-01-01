import { TestBed } from '@angular/core/testing';
import { Gauge } from './gauge';

describe('Gauge', () => {
  /** Draws the gauge of four players of level 3. */
  function draw(now: number, then?: number, numbers = false) {
    localStorage.setItem('foldborn-language', 'fr');
    const fixture = TestBed.createComponent(Gauge);
    fixture.componentRef.setInput('fight', { limits: [600, 900, 1600] });
    fixture.componentRef.setInput('now', now);
    fixture.componentRef.setInput('then', then);
    fixture.componentRef.setInput('numbers', numbers);
    fixture.detectChanges();
    const root: HTMLElement = fixture.nativeElement;
    /** Reads how wide the three parts are filled. */
    const widths = (id: string) =>
      [...root.querySelectorAll(`[data-testid="${id}"]`)].map((one) =>
        Math.round(Number(one.getAttribute('width'))),
      );
    return { root, widths, on: () => root.querySelector('.on')?.textContent?.trim() };
  }

  it('fills its parts one after the other', () => {
    const { widths, on } = draw(450);
    expect(widths('now')).toEqual([75, 0, 0]);
    expect(widths('then')).toEqual([75, 0, 0]);
    expect(on()).toBe('facile');
  });

  it('shows what the fight becomes with the enemies in hand', () => {
    const { widths, on } = draw(450, 850);
    expect(widths('now')).toEqual([75, 0, 0]);
    expect(widths('then')).toEqual([100, 83, 0]);
    expect(on()).toBe('moyen');
  });

  it('is full, without any word, past what the rules advise', () => {
    const { widths, on } = draw(6350);
    expect(widths('now')).toEqual([100, 100, 100]);
    expect(on()).toBeUndefined();
  });

  it('stays empty, without any word, as long as no enemy counts', () => {
    const { widths, on } = draw(0);
    expect(widths('now')).toEqual([0, 0, 0]);
    expect(on()).toBeUndefined();
  });

  it('writes how far each part goes', () => {
    expect(draw(850, undefined, true).root.textContent).toMatch(
      /facile\s+jusqu’à 600\s+moyen\s+jusqu’à 900\s+difficile\s+jusqu’à 1\s600/u,
    );
  });
});
