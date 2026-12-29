import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { EMPTY_SHEET, NEW_LINES } from '@rules/sheet';
import { openHero } from '../../../testing/hero';
import { EN } from '../../../core/texts';
import { byId, cursorIn, type } from '../../../testing/page';
import { WREN } from '../../../testing/samples';
import { SheetPage } from './sheet';

describe('SheetPage', () => {
  it('opens a sheet with nothing but a name', async () => {
    const { root, read } = await openHero(SheetPage, [{ ...WREN, sheet: EMPTY_SHEET }]);
    expect(root.querySelector('h1')!.textContent).toBe('Wren');
    expect(read('skill.stealth')).toBe('');
    expect(root.querySelector('details')!.open).toBe(true);
  });

  it('reminds of the points of the background until they are placed', async () => {
    const waiting = { ...WREN.sheet, background: 'Sage', pointsLeft: 3 };
    const { root } = await openHero(SheetPage, [{ ...WREN, sheet: waiting }]);
    const link = byId(root, 'to-points');
    expect(link.textContent!.trim()).toBe('Place the 3 points of Sage');
    expect(link.getAttribute('href')).toContain('/choices/background');
    expect(root.querySelectorAll('.make .button-main')).toHaveLength(1);
    TestBed.resetTestingModule();
    const placed = { ...waiting, pointsLeft: 0 };
    const page = await openHero(SheetPage, [{ ...WREN, sheet: placed }]);
    expect(page.root.querySelector('[data-testid="to-points"]')).toBeNull();
  });

  it('works the bonuses out as soon as a score changes', async () => {
    const { read, write, saved } = await openHero(SheetPage);
    expect([read('mod.dex'), read('save.dex'), read('skill.stealth')]).toEqual(['+3', '+6', '+9']);
    expect([read('initiative'), read('passive'), read('proficiency')]).toEqual(['+3', '14', '+3']);
    await write('dex', '20');
    expect([read('mod.dex'), read('save.dex'), read('skill.stealth')]).toEqual(['+5', '+8', '+11']);
    await write('level', '9');
    expect(read('skill.stealth')).toBe('+13');
    expect((await saved()).sheet).toMatchObject({ level: 9, abilities: { dex: 20, str: 8 } });
  });

  it('keeps a number corrected by hand, marks it, then gives the calculation back', async () => {
    const { root, click, read, write, saved } = await openHero(SheetPage);
    await write('skill.stealth', '11');
    expect(read('skill.stealth')).toBe('+11');
    expect(byId(root, 'back-skill.stealth').textContent).toContain('back to +9');
    expect((await saved()).sheet.corrected).toEqual({ 'skill.stealth': 11 });
    click('back-skill.stealth');
    expect(read('skill.stealth')).toBe('+9');
    expect((await saved()).sheet.corrected).toEqual({});
  });

  it('trains skills and saves with a click', async () => {
    const { click, read, saved } = await openHero(SheetPage);
    click('train-arcana');
    expect(read('skill.arcana')).toBe('+4');
    click('train-arcana');
    expect(read('skill.arcana')).toBe('+7');
    click('train-str');
    expect(read('save.str')).toBe('+2');
    expect((await saved()).sheet).toMatchObject({
      skills: { arcana: 2, stealth: 2 },
      saves: ['dex', 'int', 'str'],
    });
  });

  it('counts the hit points during a fight', async () => {
    const { click, read, saved } = await openHero(SheetPage);
    click('lose');
    expect(read('hp')).toBe('23');
    expect((await saved()).sheet).toMatchObject({ hp: 23, maxHp: 38 });
  });

  it('adds the fields a universe needs, and removes them', async () => {
    const { root, fixture, click, saved } = await openHero(SheetPage);
    click('add-extra');
    const fields = byId(root, 'extra').querySelectorAll('input');
    for (const [index, value] of ['Oxygen', '40 minutes'].entries()) {
      fields[index]!.value = value;
      fields[index]!.dispatchEvent(new Event('input'));
      fixture.detectChanges();
    }
    expect((await saved()).sheet.extras).toEqual([{ name: 'Oxygen', value: '40 minutes' }]);
    click('remove-extra');
    expect((await saved()).sheet.extras).toEqual([]);
  });

  it('keeps every part of an attack', async () => {
    const { root, fixture, click, saved } = await openHero(SheetPage);
    click('add-attack');
    click('add-attack');
    const parts = ['Sword', '+6', '1d6 + 3', 'Touch', 'Finesse'];
    const fields = root
      .querySelectorAll('[data-testid="attack"]')[1]!
      .querySelectorAll<HTMLInputElement>('input, textarea');
    for (const [index, value] of parts.entries()) {
      fields[index]!.value = value;
      fields[index]!.dispatchEvent(new Event('input'));
      fixture.detectChanges();
    }
    const { attacks } = (await saved()).sheet;
    expect(attacks.map((attack) => Object.values(attack))).toEqual([
      [...Array(5).fill(''), false],
      [...parts, false],
    ]);
  });

  it('puts the cursor in the line just added, and back on the button once it is removed', async () => {
    const { root, fixture, click } = await openHero(SheetPage);
    const { attack, item, extraName } = EN.sheet;
    const lists = { attack: attack.name, item, extra: extraName };
    for (const [list, name] of Object.entries(lists)) {
      for (const _ of [1, 2]) click(`add-${list}`);
      const lines = root.querySelectorAll(`[data-testid="${list}"]`);
      const field = lines[1]!.querySelector<HTMLInputElement>(`[placeholder="${name}"]`);
      expect(document.activeElement).toBe(field);
      expect(field).not.toBeNull();
      lines[0]!.querySelector<HTMLElement>('button:last-of-type')!.click();
      fixture.detectChanges();
      expect(cursorIn()).toBe(`add-${list}`);
    }
  });

  it('keeps a line secret', async () => {
    const { click, saved } = await openHero(SheetPage);
    click('add-attack');
    click('secret');
    expect((await saved()).sheet.attacks[0]!.secret).toBe(true);
  });

  it('keeps what an item hides, and shows it on the sheet', async () => {
    const items = [{ ...NEW_LINES.items, name: 'Ring', hides: 'Cursed' }];
    const { root, saved } = await openHero(SheetPage, [
      { ...WREN, sheet: { ...WREN.sheet, items } },
    ]);
    const field = byId<HTMLInputElement>(root, 'item-hides');
    expect(field.value).toBe('Cursed');
    type(field, 'Calls the drowned');
    expect((await saved()).sheet.items[0]).toMatchObject({
      name: 'Ring',
      hides: 'Calls the drowned',
    });
  });

  it('leads back to the fight when the reader comes from it', async () => {
    const from = { map: 'crypt', pawn: 'p1', fight: '1' };
    const { root } = await openHero(SheetPage, [WREN], {}, from);
    expect(byId(root, 'back').getAttribute('href')).toBe(
      '/campaigns/mill/maps/crypt/fight?pawn=p1',
    );
  });

  it('leads back to the map the reader comes from, else leaves it to the menu', async () => {
    const { root } = await openHero(SheetPage, [WREN], {}, { map: 'crypt', pawn: 'p1' });
    expect(byId(root, 'back').getAttribute('href')).toBe('/campaigns/mill/maps/crypt?pawn=p1');
    TestBed.resetTestingModule();
    const other = await openHero(SheetPage);
    expect(other.root.querySelector('[data-testid="back"]')).toBeNull();
    expect(byId(other.root, 'to-people').getAttribute('aria-current')).toBe('true');
  });

  it('puts the player in the trash after asking', async () => {
    const { api, click } = await openHero(SheetPage);
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    click('delete');
    await vi.waitFor(() => expect(navigate).toHaveBeenCalledWith(['/campaigns', 'mill', 'people']));
    expect(api.throwAway).toHaveBeenCalledWith('creatures', 'wren');
  });

  it('says so when the player does not exist', async () => {
    const { root } = await openHero(SheetPage, []);
    expect(byId(root, 'problem').textContent).toContain('does not exist');
  });

  it('leads to the lists, and to the next level', async () => {
    const { root } = await openHero(SheetPage);
    expect(byId(root, 'to-choices').getAttribute('href')).toContain('choices/species');
    expect(byId(root, 'to-level').textContent).toContain('6');
    expect(byId(root, 'to-level').getAttribute('href')).toContain('choices/level');
  });
});
