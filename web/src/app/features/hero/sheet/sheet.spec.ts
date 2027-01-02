import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { fill, named } from '@rules/choices';
import { readyChoices } from '@rules/ready';
import { EMPTY_SHEET, NEW_LINES, type Sheet } from '@rules/sheet';
import { openHero } from '../../../testing/hero';
import { FoundPlace } from '../../../core/found-place';
import { EN } from '../../../core/texts';
import { byId, cursorIn, type } from '../../../testing/page';
import { TRUTH, WREN } from '../../../testing/samples';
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

  it('says where to go on with a character begun in the lists, never with one copied by hand', async () => {
    const lists = readyChoices('en');
    const begun = fill(EMPTY_SHEET, named(lists, 'species', 'Dwarf')!, lists);
    const { root } = await openHero(SheetPage, [{ ...WREN, sheet: begun }]);
    const link = byId(root, 'to-resume');
    expect(link.textContent!.trim()).toBe('Go on: the class');
    expect(link.getAttribute('href')).toContain('/choices/role');
    expect(root.querySelector('[data-testid="to-choices"]')).toBeNull();
    TestBed.resetTestingModule();
    const copied = { ...EMPTY_SHEET, species: 'Dwarf', level: 1 };
    const page = await openHero(SheetPage, [{ ...WREN, sheet: copied }]);
    expect(page.root.querySelector('[data-testid="to-resume"]')).toBeNull();
    expect(byId(page.root, 'to-choices').textContent!.trim()).toBe('Choose from the lists');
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

  it('reveals what an item is, and hides it again', async () => {
    const items = [{ ...NEW_LINES.items, name: TRUTH.seen, truth: TRUTH }];
    const { root, click, read, saved } = await openHero(SheetPage, [
      { ...WREN, sheet: { ...WREN.sheet, items } },
    ]);
    expect(read('item-name')).toBe('A grey cloak');
    expect(byId(root, 'secret-truth').textContent).toContain('Cloak of Protection');
    click('reveal');
    expect(read('item-name')).toBe('Cloak of Protection');
    expect(byId(root, 'item-does').textContent).toContain('Armor Class');
    expect(byId(root, 'revealed').textContent).toContain('is now “Cloak of Protection”');
    expect((await saved()).sheet.items[0]!.truth!.revealed).toBe(true);
    click('undo-reveal');
    expect(read('item-name')).toBe('A grey cloak');
    expect(root.querySelector('[data-testid="revealed"]')).toBeNull();
    expect((await saved()).sheet.items[0]!.truth).toEqual(TRUTH);
  });

  it('counts the items a character is attuned to, and reminds without blocking', async () => {
    const items = [1, 2, 3, 4].map((count) => ({
      ...{ ...NEW_LINES.items, name: `Cloak ${count}`, attuned: count < 4 },
      truth: { ...TRUTH, name: `Cloak ${count}`, revealed: true },
    }));
    const { root, saved, fixture } = await openHero(SheetPage, [
      { ...WREN, sheet: { ...WREN.sheet, items } },
    ]);
    const count = () => byId(root, 'attuned-count').textContent!.trim();
    expect(count()).toBe('Attuned to 3 items out of 3');
    expect(root.querySelector('[data-testid="too-many"]')).toBeNull();
    const buttons = root.querySelectorAll<HTMLElement>('[data-testid="attune"]');
    expect([...buttons].map(({ textContent }) => textContent!.trim())).toEqual([
      ...['Attuned', 'Attuned', 'Attuned', 'Attune'],
    ]);
    buttons[3]!.click();
    fixture.detectChanges();
    expect(count()).toBe('Attuned to 4 items out of 3');
    expect(byId(root, 'too-many').textContent).toContain('nothing is blocked');
    expect((await saved()).sheet.items.every(({ attuned }) => attuned)).toBe(true);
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

  describe('on a phone', () => {
    /** Turns the window into a phone, or into a computer. */
    let turn: (matches: boolean) => void;
    beforeEach(() => {
      const query = Object.assign(new EventTarget(), { matches: true });
      vi.stubGlobal('matchMedia', () => query);
      turn = (matches) => {
        query.matches = matches;
        query.dispatchEvent(Object.assign(new Event('change'), { matches }));
      };
    });
    afterEach(() => vi.unstubAllGlobals());

    /** Reads the folded lines: their titles, and what they say. */
    const lines = (root: HTMLElement) =>
      Object.fromEntries(
        [...root.querySelectorAll('app-fold')].map((fold) => [
          fold.querySelector('.title')!.textContent,
          fold.querySelector('.summary')!.textContent,
        ]),
      );

    it('folds the sheet: each part says in one line what matters in it', async () => {
      const { attacks, items, extras } = NEW_LINES;
      const slots = EMPTY_SHEET.slots.map((slot, at) => (at ? slot : { max: 4, used: 1 }));
      const sheet: Sheet = {
        ...WREN.sheet,
        attacks: [
          { ...attacks, name: 'Dagger', bonus: '+6' },
          { ...attacks, name: 'A long stare' },
        ],
        coins: { ...WREN.sheet.coins, gp: 8, cp: 3 },
        extras: [{ ...extras, name: 'Oxygen', value: '12' }],
        hitDice: '5d8',
        items: [{ ...items, name: 'Rope' }],
        notes: `December 22, ${new Date().getFullYear()}\nLies about the key.\n\nMay 2, 2024\nSings.`,
        slots,
      };
      const { root } = await openHero(SheetPage, [{ ...WREN, sheet }]);
      expect(lines(root)).toMatchInlineSnapshot(`
        {
          "Abilities and traits": "Class, species, feats, languages and tools",
          "Ability scores": "Str −1, Dex +3, Con +2, Int +1, Wis +1, Cha +2",
          "Attacks": "Dagger +6, A long stare",
          "Equipment": "1 item, 8 gp, 3 cp",
          "Sheet received": "wren.pdf",
          "Skills": "2 proficient, passive perception 14",
          "Spells": "3 free slots",
          "Story": "Past, personality, ideals, bonds, flaws",
          "The rest of the fight": "Hit dice 5d8, death saves, inspiration",
          "Unique to your universe": "Oxygen 12",
          "Your notes": "Never shown, the last one on December 22",
        }
      `);
      expect(root.querySelectorAll('.unfolded')).toHaveLength(0);
      expect(root.querySelector('app-skills, app-attacks, .identity')).toBeNull();
      expect(byId(root, 'fold-spells').getAttribute('href')).toContain('/spells');
    });

    it('says what is still empty', async () => {
      const { root } = await openHero(SheetPage, [{ ...WREN, sheet: EMPTY_SHEET }]);
      expect(lines(root)).toMatchInlineSnapshot(`
        {
          "Abilities and traits": "Class, species, feats, languages and tools",
          "Ability scores": "Nothing yet",
          "Attacks": "Nothing yet",
          "Equipment": "Nothing yet",
          "Sheet received": "wren.pdf",
          "Skills": "None proficient",
          "Spells": "Nothing yet",
          "Story": "Past, personality, ideals, bonds, flaws",
          "The rest of the fight": "Hit dice, death saves, inspiration",
          "Unique to your universe": "Nothing yet",
          "Your notes": "Never shown",
        }
      `);
    });

    it('opens a part in its place, where everything is still written', async () => {
      const { root, click, write, saved } = await openHero(SheetPage);
      click('lose');
      click('fold-attacks');
      click('fold-story');
      expect(byId(root, 'fold-attacks').getAttribute('aria-expanded')).toBe('true');
      expect(root.querySelector('app-fold + .unfolded app-attacks')).not.toBeNull();
      await write('past', 'A sailor.');
      expect((await saved()).sheet).toMatchObject({ hp: WREN.sheet.hp! - 1, past: 'A sailor.' });
      click('fold-story');
      expect(root.querySelectorAll('.unfolded')).toHaveLength(1);
      click('fold-identity');
      await write('species', 'Halfling');
      expect(byId(root, 'summary').textContent).toContain('Halfling');
    });

    it('opens the part the reader comes for', async () => {
      const { root, fixture } = await openHero(SheetPage);
      const { wanted } = TestBed.inject(FoundPlace);
      for (const [place, part] of Object.entries({
        notes: 'notes',
        item: 'equipment',
        feats: 'capacities',
      })) {
        wanted.set(`sheet:${place}`);
        fixture.detectChanges();
        expect(byId(root, `fold-${part}`).getAttribute('aria-expanded')).toBe('true');
        expect(wanted()).toBeNull();
      }
    });

    it('shows the whole sheet again when the window widens', async () => {
      const { root, fixture } = await openHero(SheetPage);
      expect(root.querySelector('.folded')).not.toBeNull();
      turn(false);
      fixture.detectChanges();
      expect(root.querySelector('.folded')).toBeNull();
      expect(root.querySelector('app-skills')).not.toBeNull();
    });
  });
});
