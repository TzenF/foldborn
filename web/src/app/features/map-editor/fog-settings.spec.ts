import { TestBed } from '@angular/core/testing';
import { TORCH } from '@rules/fog';
import type { Fog } from '@rules/map-state';
import { byId } from '../../testing/page';
import { FogSettings } from './fog-settings';

const FOG: Fog = { on: true, far: null, seen: ['oooo', '....', '....', '....'] };

describe('FogSettings', () => {
  /** Opens the settings of a map. */
  function open(fog: Fog | null, isShown = false) {
    localStorage.setItem('foldborn-language', 'en');
    const fixture = TestBed.createComponent(FogSettings);
    fixture.componentRef.setInput('fog', fog);
    fixture.componentRef.setInput('isShown', isShown);
    const asked: unknown[] = [];
    fixture.componentInstance.turned.subscribe((on) => asked.push(on));
    fixture.componentInstance.lit.subscribe((far) => {
      asked.push(far);
      fixture.componentRef.setInput('fog', { ...FOG, far });
    });
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    /** Clicks something and lets the page follow. */
    const click = (id: string) => {
      byId(root, id).click();
      fixture.detectChanges();
    };
    /** Tells which way of seeing is chosen. */
    const chosen = () =>
      ['far-noLimit', 'far-torch', 'far-other'].find(
        (id) => byId(root, id).getAttribute('aria-pressed') === 'true',
      );
    return { root, asked, click, chosen };
  }

  it('offers nothing more until the map hides', () => {
    const { root, asked, click } = open(null);
    expect(root.querySelector('[data-testid="far-torch"]')).toBeNull();
    click('hide-unexplored');
    expect(asked).toEqual([true]);
  });

  it('lets the characters see without a limit, with a torch, or as far as asked', () => {
    const { root, asked, click, chosen } = open(FOG);
    expect(chosen()).toBe('far-noLimit');
    click('far-torch');
    expect(chosen()).toBe('far-torch');
    expect(byId(root, 'far').textContent).toBe('40 ft, or 8 cells');
    click('far-other');
    expect(chosen()).toBe('far-other');
    for (let cells = 12; cells > TORCH; cells -= 1) click('fewer');
    expect(asked.at(-1)).toBe(TORCH);
    // Eight cells, but still their own number: the buttons to change it do not go away.
    expect(chosen()).toBe('far-other');
  });

  it('asks before it shows everything to the players who look at the map', () => {
    const { root, asked, click } = open(FOG, true);
    const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValue(true);
    click('hide-unexplored');
    expect(asked).toEqual([]);
    expect(byId<HTMLInputElement>(root, 'hide-unexplored').checked).toBe(true);
    click('hide-unexplored');
    expect(asked).toEqual([false]);
    expect(confirm).toHaveBeenCalledTimes(2);
  });
});
