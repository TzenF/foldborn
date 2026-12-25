import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { byId } from '../../testing/page';
import { BELOW, MILLER } from '../../testing/samples';
import { MapTale } from './map-tale';

describe('MapTale', () => {
  it('reads the chapter the reader comes from, marks the passage of the map, and can change', () => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(MapTale);
    fixture.componentRef.setInput('campaignId', 'mill');
    fixture.componentRef.setInput('mapId', 'crypt');
    fixture.componentRef.setInput('chapters', [MILLER, BELOW]);
    fixture.componentRef.setInput('first', 'below');
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    expect(root.querySelector('h2')!.textContent).toBe('Below the mill');
    expect(root.querySelector('.here')!.textContent).toContain('Three skeletons sleep.');
    expect(root.querySelector('textarea')).toBeNull();
    const which = byId<HTMLSelectElement>(root, 'which');
    which.value = 'miller';
    which.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(root.querySelector('h2')!.textContent).toBe('The miller is gone');
  });
});
