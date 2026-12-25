import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import type { SaveStatus } from '../core/autosave';
import { byId } from '../testing/page';
import { SaveStatusLine } from './save-status';

describe('SaveStatusLine', () => {
  /** Shows the state of several saves. */
  function open(...statuses: SaveStatus[]) {
    localStorage.setItem('foldborn-language', 'en');
    const fixture = TestBed.createComponent(SaveStatusLine);
    const saves = statuses.map((status) => ({ status: signal(status), savedAt: signal(null) }));
    fixture.componentRef.setInput('saves', saves);
    fixture.detectChanges();
    return { fixture, root: fixture.nativeElement as HTMLElement };
  }

  /** Tells whether closing the window would ask first. */
  function asks(): boolean {
    const event = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(event);
    return event.defaultPrevented;
  }

  it('says nothing and lets the window close when all is saved', () => {
    const { root } = open('saved', 'saved');
    expect(root.textContent!.trim()).toBe('');
    expect(asks()).toBe(false);
  });

  it('shows the most worrying state, and holds the window', () => {
    const { root } = open('saved', 'failed', 'saving');
    expect(root.textContent).toContain('Not saved');
    expect(root.classList).toContain('error');
    expect(asks()).toBe(true);
  });

  it('offers to reload what changed in another window', () => {
    const { fixture, root } = open('outdated');
    const reload = vi.fn();
    fixture.componentInstance.reload.subscribe(reload);
    byId(root, 'reload').click();
    expect(reload).toHaveBeenCalledOnce();
  });
});
