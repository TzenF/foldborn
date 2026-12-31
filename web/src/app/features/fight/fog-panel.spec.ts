import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { byId } from '../../testing/page';
import { FightStore } from './fight-store';
import { FogPanel } from './fog-panel';

describe('FogPanel', () => {
  it('changes the tool, hides everything again, and names whose turn it goes back to', () => {
    localStorage.setItem('foldborn-language', 'en');
    const store = {
      isUncovering: signal(true),
      active: signal({ id: 'p1' }),
      nameOf: () => 'Brann',
      isHero: () => true,
      act: vi.fn(),
      clear: vi.fn(),
    };
    TestBed.configureTestingModule({ providers: [{ provide: FightStore, useValue: store }] });
    const fixture = TestBed.createComponent(FogPanel);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    byId(root, 'cover').click();
    expect(store.isUncovering()).toBe(false);
    byId(root, 'cover-all').click();
    expect(store.act).toHaveBeenCalledOnce();
    expect(byId(root, 'back-to-turn').textContent!.trim()).toBe('Back to Brann’s turn');
    byId(root, 'back-to-turn').click();
    expect(store.clear).toHaveBeenCalledOnce();
  });
});
