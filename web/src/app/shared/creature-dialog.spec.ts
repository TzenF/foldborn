import { TestBed } from '@angular/core/testing';
import { EMPTY_SHEET } from '@rules/sheet';
import { Api } from '../core/api';
import { supportDialogs } from '../testing/page';
import { MIRA } from '../testing/samples';
import { CreatureDialog } from './creature-dialog';

describe('CreatureDialog', () => {
  const api = { addCreature: vi.fn() };

  /** Opens the form for a neutral character and fills in its name. */
  function open() {
    localStorage.setItem('foldborn-language', 'en');
    supportDialogs();
    TestBed.configureTestingModule({ providers: [{ provide: Api, useValue: api }] });
    const fixture = TestBed.createComponent(CreatureDialog);
    fixture.detectChanges();
    fixture.componentInstance.open('mill', 'other');
    fixture.detectChanges();
    const root: HTMLElement = fixture.nativeElement;
    root.querySelector<HTMLInputElement>('input[name="name"]')!.value = ' Mira ';
    root.querySelector<HTMLInputElement>('input[value="horse"]')!.checked = true;
    const added = vi.fn();
    fixture.componentInstance.added.subscribe(added);
    return { fixture, root, added };
  }

  it('saves the creature, closes and tells the page', async () => {
    api.addCreature.mockResolvedValue(MIRA);
    const { fixture, root, added } = open();
    expect(root.textContent).toContain('Add a character');
    root.querySelector('form')!.dispatchEvent(new Event('submit'));
    await fixture.whenStable();
    expect(api.addCreature).toHaveBeenCalledWith('mill', {
      side: 'other',
      name: 'Mira',
      figure: 'horse',
      imageId: null,
      sheet: EMPTY_SHEET,
    });
    expect(added).toHaveBeenCalledWith(MIRA);
    expect(root.querySelector('dialog')!.open).toBe(false);
  });

  it('adds a player the same way', async () => {
    api.addCreature.mockResolvedValue(MIRA);
    const { fixture, root } = open();
    fixture.componentInstance.open('mill', 'hero');
    fixture.detectChanges();
    root.querySelector<HTMLInputElement>('input[name="name"]')!.value = 'Wren';
    root.querySelector('form')!.dispatchEvent(new Event('submit'));
    await fixture.whenStable();
    expect(api.addCreature.mock.lastCall![1]).toMatchObject({ side: 'hero', name: 'Wren' });
  });

  it('stays open with its content when the server does not answer', async () => {
    api.addCreature.mockRejectedValue(new Error('down'));
    const { fixture, root, added } = open();
    root.querySelector('form')!.dispatchEvent(new Event('submit'));
    await fixture.whenStable();
    fixture.detectChanges();
    expect(root.querySelector('dialog')!.open).toBe(true);
    expect(root.querySelector('[role="alert"]')).not.toBeNull();
    expect(added).not.toHaveBeenCalled();
  });
});
