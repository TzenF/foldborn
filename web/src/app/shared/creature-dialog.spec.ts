import { TestBed } from '@angular/core/testing';
import type { Creature } from '@rules/campaign';
import { EMPTY_SHEET } from '@rules/sheet';
import { Api } from '../core/api';
import { byId, supportDialogs } from '../testing/page';
import { MIRA, SKELETON } from '../testing/samples';
import { CreatureDialog } from './creature-dialog';

describe('CreatureDialog', () => {
  const api = { addCreature: vi.fn() };

  /** Chooses what the enemy starts from. */
  function choose(root: HTMLElement, value: string) {
    const field = byId<HTMLSelectElement>(root, 'start');
    field.value = value;
    field.dispatchEvent(new Event('change'));
  }

  /** Opens the form for an enemy and fills in its name. */
  function open(mine: readonly Creature[] = []) {
    localStorage.setItem('foldborn-language', 'en');
    supportDialogs();
    TestBed.configureTestingModule({ providers: [{ provide: Api, useValue: api }] });
    const fixture = TestBed.createComponent(CreatureDialog);
    fixture.detectChanges();
    fixture.componentInstance.open('mill', 'foe', mine);
    fixture.detectChanges();
    const root: HTMLElement = fixture.nativeElement;
    root.querySelector<HTMLInputElement>('input[name="name"]')!.value = ' Skeleton ';
    root.querySelector<HTMLInputElement>('input[value="ghoul"]')!.checked = true;
    const added = vi.fn();
    fixture.componentInstance.added.subscribe(added);
    return { fixture, root, added };
  }

  it('saves the creature, closes and tells the page', async () => {
    api.addCreature.mockResolvedValue(SKELETON);
    const { fixture, root, added } = open();
    root.querySelector('form')!.dispatchEvent(new Event('submit'));
    await fixture.whenStable();
    expect(api.addCreature).toHaveBeenCalledWith('mill', {
      side: 'foe',
      name: 'Skeleton',
      figure: 'ghoul',
      imageId: null,
      sheet: EMPTY_SHEET,
    });
    expect(added).toHaveBeenCalledWith(SKELETON);
    expect(root.querySelector('dialog')!.open).toBe(false);
  });

  it('adds a neutral character, which starts from no ready-made enemy', async () => {
    api.addCreature.mockResolvedValue(MIRA);
    const { fixture, root } = open();
    fixture.componentInstance.open('mill', 'other', [SKELETON]);
    fixture.detectChanges();
    expect(root.textContent).toContain('Add a character');
    expect(root.textContent).not.toContain('Wolf');
    root.querySelector<HTMLInputElement>('input[name="name"]')!.value = 'Mira';
    root.querySelector('form')!.dispatchEvent(new Event('submit'));
    await fixture.whenStable();
    expect(api.addCreature.mock.lastCall![1]).toMatchObject({ side: 'other', name: 'Mira' });
  });

  it('starts from a ready-made enemy, with its whole sheet', async () => {
    api.addCreature.mockResolvedValue(SKELETON);
    const { fixture, root } = open();
    choose(root, 'ready:wolf');
    expect(root.querySelector<HTMLInputElement>('input[name="name"]')!.value).toBe('Wolf');
    root.querySelector('form')!.dispatchEvent(new Event('submit'));
    await fixture.whenStable();
    expect(api.addCreature.mock.lastCall![1]).toMatchObject({
      name: 'Wolf',
      figure: 'beast',
      sheet: { armor: 12, maxHp: 11 },
    });
  });

  it('copies an enemy of the campaign without changing it', async () => {
    api.addCreature.mockResolvedValue(SKELETON);
    const { fixture, root } = open([SKELETON]);
    choose(root, 'mine:skeleton');
    root.querySelector('form')!.dispatchEvent(new Event('submit'));
    await fixture.whenStable();
    expect(api.addCreature.mock.lastCall![1]).toMatchObject({ name: 'Skeleton, copy' });
    expect(SKELETON.name).toBe('Skeleton');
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
