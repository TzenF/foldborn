import { TestBed } from '@angular/core/testing';
import { Api } from '../../core/api';
import { Invitations } from '../../core/invitations';
import { fakeInvitations } from '../../testing/invitation';
import { byId, settle, supportDialogs } from '../../testing/page';
import { LETTER } from '../../testing/samples';
import { ShownHere } from './shown-here';

describe('ShownHere', () => {
  /** Shows the letter on the only screen. */
  async function open() {
    supportDialogs();
    const api = fakeInvitations();
    TestBed.configureTestingModule({ providers: [{ provide: Api, useValue: api }] });
    const fixture = TestBed.createComponent(ShownHere);
    fixture.detectChanges();
    const dialog = byId<HTMLDialogElement>(fixture.nativeElement, 'shown-here');
    expect(dialog.open).toBe(false);
    await TestBed.inject(Invitations).show(LETTER);
    await settle(fixture);
    /** Presses a key. */
    const press = async (key: string) => {
      dialog.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
      await settle(fixture);
    };
    return { api, dialog, press };
  }

  it('covers the page with the letter alone, and any key brings it back', async () => {
    const { api, dialog, press } = await open();
    expect(dialog.open).toBe(true);
    expect(dialog.textContent!.trim()).toBe(LETTER.text);
    await press('ArrowDown');
    expect(dialog.open).toBe(true);
    await press('a');
    expect(dialog.open).toBe(false);
    expect(api.withdraw).toHaveBeenCalledOnce();
  });

  it('goes back with a click too', async () => {
    const { api, dialog } = await open();
    dialog.click();
    await Promise.resolve();
    expect(api.withdraw).toHaveBeenCalledOnce();
  });
});
