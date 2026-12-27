import type { Creature } from '@rules/campaign';
import { EMPTY_CHOICE, EMPTY_SPELL, type OwnChoice } from '@rules/choices';
import { EMPTY_SHEET, type Sheet } from '@rules/sheet';
import { openHero } from '../../testing/hero';
import { byId, settle } from '../../testing/page';
import { MILL, WREN } from '../../testing/samples';
import { ChoicesPage } from './choices';

const SOLDIER: OwnChoice = {
  id: 'soldier',
  kind: 'role',
  content: { ...EMPTY_CHOICE, name: 'Trooper', hitDie: 10, gains: [] },
};
const SPARK: OwnChoice = {
  id: 'spark',
  kind: 'spell',
  content: { ...EMPTY_SPELL, name: 'Red spark', level: 1, effect: '1d6 fire' },
};

/** A character with what the test needs on its sheet, and nothing else. */
const hero = (sheet: Partial<Sheet>): Creature => ({
  ...WREN,
  sheet: { ...EMPTY_SHEET, ...sheet },
});

/** Opens one tab of the choices of a character. */
async function open(part: string, sheet: Partial<Sheet>, own: OwnChoice[] = [], hidden = ['']) {
  const page = await openHero(ChoicesPage, [hero(sheet)], {}, { part });
  const { api, fixture, root } = page;
  api.campaign.mockResolvedValue({
    ...MILL,
    creatures: [hero(sheet)],
    choices: own,
    hidden: hidden.filter(Boolean),
  });
  if (own.length || hidden[0]) {
    await (fixture.componentInstance as unknown as { load(): Promise<void> }).load();
    await settle(fixture);
  }
  return {
    ...page,
    /** Lists the texts of every element marked the same way. */
    texts: (id: string) =>
      [...root.querySelectorAll(`[data-testid="${id}"]`)].map((one) => one.textContent!.trim()),
    /** Clicks the element that says something. */
    choose: (id: string, text: string) => {
      const all = [...root.querySelectorAll<HTMLElement>(`[data-testid="${id}"]`)];
      all.find((one) => one.textContent!.trim().startsWith(text))!.click();
      fixture.detectChanges();
    },
  };
}

/** Waits for the list of spells, which comes apart. */
async function listed(root: HTMLElement, fixture: { detectChanges(): void }): Promise<void> {
  await vi.waitFor(() => {
    fixture.detectChanges();
    byId(root, 'spell');
  });
}

describe('ChoicesPage', () => {
  it('shows what the character already is, tab by tab', async () => {
    const { root } = await open('species', { species: 'Orc', role: 'Paladin', level: 2 });
    expect(byId(root, 'tab-species').textContent).toContain('Orc');
    expect(byId(root, 'tab-role').textContent).toContain('Paladin');
    expect(byId(root, 'tab-subclass').textContent).toContain('At level 3');
    expect(byId(root, 'tab-background').textContent).toContain('To choose');
    expect(byId(root, 'tab-level').textContent).toContain('2');
    expect(byId(root, 'tab-species').getAttribute('aria-current')).toBeTruthy();
  });

  it('lists the 12 classes and tells what one allows before it is taken', async () => {
    const { root, texts, choose, api } = await open('role', {});
    expect(texts('ready-choice')).toHaveLength(12);
    choose('ready-choice', 'Paladin');
    expect(byId(root, 'shown').textContent).toBe('Paladin');
    const page = root.textContent!;
    for (const fact of ['d10', 'Wisdom and Charisma', 'Choose 2 skills', 'Lay On Hands'])
      expect(page).toContain(fact);
    expect(api.saveCreature).not.toHaveBeenCalled();
  });

  it('fills in the empty boxes only, then undoes it all', async () => {
    const abilities = { ...EMPTY_SHEET.abilities, str: 17 };
    const { click, choose, root, saved, texts } = await open('role', { abilities });
    choose('ready-choice', 'Paladin');
    click('skill-athletics');
    click('skill-persuasion');
    click('fill');
    const { sheet } = await saved();
    expect(sheet).toMatchObject({ role: 'Paladin', hitDice: '1d10', saves: ['wis', 'cha'] });
    expect(sheet.abilities.str).toBe(17);
    expect(sheet.abilities.cha).toBe(14);
    expect(sheet.skills).toEqual({ athletics: 1, persuasion: 1 });
    expect(sheet.items.length).toBeGreaterThan(0);
    expect(byId(root, 'written').textContent).toContain('class');
    click('undo');
    expect((await saved()).sheet).toEqual({ ...EMPTY_SHEET, abilities });
    expect(texts('undo')).toEqual([]);
  });

  it('leaves the starting kit out when asked, and takes other scores', async () => {
    const { click, choose, root, saved, write } = await open('role', {});
    choose('ready-choice', 'Fighter');
    await write('score-str', '12');
    byId<HTMLInputElement>(root, 'kit').click();
    click('fill');
    const { sheet } = await saved();
    expect(sheet.abilities.str).toBe(12);
    expect([sheet.items, sheet.attacks]).toEqual([[], []]);
  });

  it('writes only the name', async () => {
    const { click, choose, saved } = await open('role', {});
    choose('ready-choice', 'Paladin');
    click('write');
    expect((await saved()).sheet).toEqual({ ...EMPTY_SHEET, role: 'Paladin' });
  });

  it('warns in one sentence about a third skill, and lets it through', async () => {
    const { click, choose, root, texts, saved } = await open('role', {});
    choose('ready-choice', 'Paladin');
    click('skill-athletics');
    click('skill-persuasion');
    expect(texts('hint')).toEqual([]);
    click('skill-religion');
    expect(byId(root, 'hint').textContent).toContain('3');
    click('fill');
    expect(Object.keys((await saved()).sheet.skills)).toHaveLength(3);
  });

  it('writes a name that is in no list, without a warning', async () => {
    const { click, write, texts, saved } = await open('role', {});
    await write('search-list', 'Submariner');
    expect(texts('ready-choice')).toEqual([]);
    click('write-own');
    expect((await saved()).sheet.role).toBe('Submariner');
    expect(texts('hint')).toEqual([]);
  });

  it('puts the subclasses of the class first', async () => {
    const { texts } = await open('subclass', { role: 'Paladin', level: 3 });
    expect(texts('ready-choice')).toEqual(['Oath of Devotion']);
    expect(texts('other-choice')).toHaveLength(11);
  });

  it('shares the points of a background', async () => {
    const abilities = { str: 15, dex: 13, con: 14, int: 8, wis: 10, cha: 12 };
    const { click, choose, root, fixture, saved } = await open('background', { abilities });
    choose('ready-choice', 'Soldier');
    /** Adds a point to an ability. */
    const more = (id: string) => {
      byId(byId(root, id), 'more').click();
      fixture.detectChanges();
    };
    more('point-str');
    more('point-str');
    more('point-con');
    click('raise');
    expect((await saved()).sheet.abilities).toEqual({ ...abilities, str: 17, con: 15 });
  });

  it('offers what the reader invented, and hides what the campaign does not want', async () => {
    const { root, texts, choose, click, saved } = await open('role', {}, [SOLDIER], ['roles']);
    expect(texts('ready-choice')).toEqual([]);
    choose('own-choice', 'Trooper');
    expect(byId(root, 'correct').getAttribute('href')).toContain('/choices/soldier');
    click('fill');
    expect((await saved()).sheet).toMatchObject({ role: 'Trooper', hitDice: '1d10' });
  });

  it('says what to do when nothing is offered', async () => {
    const { root, texts } = await open('species', {}, [], ['species']);
    expect(root.textContent).toContain('Nothing to choose from yet');
    expect(texts('create')).toEqual(['Create a species']);
    expect(byId(root, 'to-offers').getAttribute('href')).toBe('/campaigns/mill/choices');
  });

  it('shows first the spells a level 1 paladin can take, and adds one complete', async () => {
    const { root, fixture, texts, choose, click, saved } = await open('spells', {
      role: 'Paladin',
      level: 1,
    });
    await listed(root, fixture);
    expect(texts('spell')).toHaveLength(13);
    expect(byId(root, 'allowed').textContent).toContain('2');
    choose('spell', 'Cure Wounds');
    click('add');
    const [spell] = (await saved()).sheet.spells;
    expect(spell).toMatchObject({ name: 'Cure Wounds', level: 1 });
    expect(spell!.range && spell!.duration && spell!.description).toBeTruthy();
    expect(byId<HTMLButtonElement>(root, 'add').disabled).toBe(true);
    click('remove');
    expect((await saved()).sheet.spells).toEqual([]);
  });

  it('searches the 339 spells by name, class and level', async () => {
    const { root, fixture, texts, write } = await open('spells', {});
    await listed(root, fixture);
    expect(texts('spell')).toHaveLength(339);
    /** Picks a value in one of the two lists. */
    const select = (id: string, value: string) => {
      const list = byId<HTMLSelectElement>(root, id);
      list.value = value;
      list.dispatchEvent(new Event('change'));
      fixture.detectChanges();
    };
    select('role', 'role.wizard');
    select('level', '3');
    await write('search-list', 'fireb');
    expect(texts('spell')).toEqual(['Fireball']);
    select('role', 'role.cleric');
    expect(texts('spell')).toEqual([]);
  });

  it('offers a spell of the reader, even when those of D&D are hidden', async () => {
    const { root, fixture, texts } = await open('spells', {}, [SPARK], ['spells']);
    await listed(root, fixture);
    expect(texts('spell')).toEqual(['Red spark']);
  });

  it('goes up a level only when asked, with what the die gave', async () => {
    const abilities = { str: 16, dex: 10, con: 14, int: 8, wis: 10, cha: 14 };
    const start = { role: 'Paladin', level: 2, abilities, maxHp: 20, hp: 15 };
    const { root, api, click, write, saved } = await open('level', start);
    expect(byId(root, 'title').textContent).toContain('3');
    expect(root.textContent).toContain('Channel Divinity');
    expect(api.saveCreature).not.toHaveBeenCalled();
    await write('roll', '9');
    expect(byId(root, 'gained').textContent).toContain('11');
    click('go');
    expect((await saved()).sheet).toMatchObject({ level: 3, maxHp: 31, hp: 26 });
    expect(byId(root, 'reached').textContent).toContain('3');
    expect(byId(root, 'to-subclass').getAttribute('href')).toContain('subclass');
    click('undo');
    expect((await saved()).sheet).toMatchObject({ level: 2, maxHp: 20, hp: 15 });
  });

  it('goes up a level with a class it does not know', async () => {
    const { click, write, saved } = await open('level', { role: 'Diver', level: 1, maxHp: 8 });
    await write('roll', '5');
    click('go');
    expect((await saved()).sheet).toMatchObject({ role: 'Diver', level: 2, maxHp: 13 });
  });
});
