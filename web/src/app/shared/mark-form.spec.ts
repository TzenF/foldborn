import { TestBed } from '@angular/core/testing';
import type { Mark } from '@rules/map-state';
import { byId } from '../testing/page';
import { MarkForm } from './mark-form';
import { Stepper } from './stepper';

describe('MarkForm', () => {
  const trap: Mark = { id: 'm', x: 1, y: 1, kind: 'trap', text: 'Spikes', shown: false };

  it('lets a trap be shown to the players, never a note', () => {
    const fixture = TestBed.createComponent(MarkForm);
    fixture.componentRef.setInput('mark', trap);
    fixture.detectChanges();
    const changed = vi.fn();
    fixture.componentInstance.changed.subscribe(changed);
    const root: HTMLElement = fixture.nativeElement;
    byId(root, 'mark-shown').click();
    expect(changed).toHaveBeenLastCalledWith({ ...trap, shown: true });
    byId(root, 'mark-note').click();
    expect(changed).toHaveBeenLastCalledWith({ ...trap, kind: 'note' });
    fixture.componentRef.setInput('mark', { ...trap, kind: 'note' });
    fixture.detectChanges();
    expect(root.querySelector('[data-testid="mark-shown"]')).toBeNull();
  });
});

describe('Stepper', () => {
  it('stops at its limits', () => {
    const fixture = TestBed.createComponent(Stepper);
    fixture.componentRef.setInput('value', 1);
    fixture.componentRef.setInput('min', 1);
    fixture.componentRef.setInput('max', 2);
    fixture.detectChanges();
    const changed = vi.fn();
    fixture.componentInstance.changed.subscribe(changed);
    const root: HTMLElement = fixture.nativeElement;
    byId(root, 'fewer').click();
    byId(root, 'more').click();
    expect(changed.mock.calls).toEqual([[2]]);
  });
});
