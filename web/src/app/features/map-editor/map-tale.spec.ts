import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { byId } from '../../testing/page';
import { BELOW, CRYPT, MILLER } from '../../testing/samples';
import { MapTale } from './map-tale';

describe('MapTale', () => {
  it('reads the chapter the reader comes from, leads to its other maps, and can change', () => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(MapTale);
    const tower = { ...CRYPT, id: 'tower', name: 'The tower' };
    fixture.componentRef.setInput('campaignId', 'mill');
    fixture.componentRef.setInput('mapId', 'crypt');
    fixture.componentRef.setInput('maps', [CRYPT, tower]);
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
    const which = byId<HTMLSelectElement>(root, 'which');
    which.value = 'miller';
    which.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(root.querySelector('h2')!.textContent).toBe('The miller is gone');
    expect(root.querySelector('[data-testid="other-map"]')).toBeNull();
  });
});
