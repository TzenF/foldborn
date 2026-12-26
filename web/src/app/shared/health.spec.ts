import { TestBed } from '@angular/core/testing';
import { EMPTY_SHEET } from '@rules/sheet';
import { WREN } from '../testing/samples';
import { Health } from './health';

describe('Health', () => {
  /** Shows the health of a sheet. */
  function show(sheet = WREN.sheet) {
    localStorage.setItem('foldborn-language', 'en');
    const fixture = TestBed.createComponent(Health);
    fixture.componentRef.setInput('sheet', sheet);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('says how many points are left, and draws them', () => {
    const root = show();
    expect(root.textContent).toContain('24 HP of 38');
    expect(root.querySelector<HTMLElement>('.bar span')!.style.width).toMatch(/^63\./);
  });

  it('never draws more than the whole bar', () => {
    const root = show({ ...WREN.sheet, hp: 50 });
    expect(root.querySelector<HTMLElement>('.bar span')!.style.width).toBe('100%');
  });

  it('shows nothing until the points are known', () => {
    expect(show(EMPTY_SHEET).textContent!.trim()).toBe('');
  });
});
