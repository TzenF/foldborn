import { describe, expect, it } from 'vitest';
import {
  EMPTY_CHOICE,
  type OwnChoice,
  addSkills,
  addSpell,
  allChoices,
  chosenOn,
  fill,
  named,
  withLineage,
  writeName,
} from '../src/choices.ts';
import {
  type CreationStep,
  skillsLeft,
  spellsLeft,
  stepAfter,
  stepToResume,
  waitsOf,
} from '../src/creation.ts';
import { readySpells } from '../src/ready-spells.ts';
import { readyChoices } from '../src/ready.ts';
import { EMPTY_SHEET, type Sheet, type Skill } from '../src/sheet.ts';

const EN = readyChoices('en');
const FR = readyChoices('fr');
type Kind = 'species' | 'role' | 'subclass' | 'background';

/** Finds one of the choices of the free rules. */
const ready = (kind: Kind, name: string) => named(EN, kind, name)!;
/** Fills in a sheet with a choice, and the skills taken there. */
const take = (sheet: Sheet, kind: Kind, name: string, skills: readonly Skill[] = []) =>
  fill(sheet, ready(kind, name), EN, {
    skills: kind === 'background' ? ready(kind, name).skills : skills,
    scores: [15, 14, 13, 12, 10, 8],
  });
/** Gives a sheet with a few parts filled in by hand. */
const sheet = (part: Partial<Sheet>): Sheet => ({ ...EMPTY_SHEET, ...part });
/** Gives a sheet the skills named. */
const skilled = (...skills: Skill[]) => addSkills(EMPTY_SHEET, skills).skills;
/** Writes what each step waits for, in short. */
const said = (from: Sheet, hidden: string[] = [], choices = EN) =>
  Object.entries(waitsOf(from, choices, hidden)).map(([step, { kind, count }]) =>
    kind === 'choice' ? step : `${step}: ${count} ${kind}`,
  );

describe('what a new character waits for', () => {
  it('is everything at first, but neither a subclass nor spells before a class', () => {
    expect(said(EMPTY_SHEET)).toEqual(['species', 'role', 'background', 'languages: 3 languages']);
    expect(said(sheet({ level: 3 }))).not.toContain('subclass');
  });

  it('goes down one step at a time, to nothing for a cleric', () => {
    let hero = take(EMPTY_SHEET, 'species', 'Dwarf');
    expect(said(hero)).toEqual(['role', 'background', 'languages: 3 languages']);
    hero = take(hero, 'role', 'Cleric');
    expect(said(hero)).toEqual([
      'role: 2 skills',
      'background',
      'languages: 3 languages',
      'spells: 7 spells',
    ]);
    hero = addSkills(hero, ['history', 'medicine']);
    hero = take(hero, 'background', 'Acolyte');
    expect(said(hero)[0]).toBe('background: 3 points');
    hero = { ...hero, pointsLeft: 0, languages: 'Common, Dwarvish, Giant' };
    expect(said(hero)).toEqual(['spells: 7 spells']);
    const spells = readySpells('en').filter(({ roles }) => roles.includes('cleric'));
    for (const [level, count] of [
      [0, 3],
      [1, 4],
    ] as const)
      for (const spell of spells.filter((one) => one.level === level).slice(0, count))
        hero = addSpell(hero, spell);
    expect(said(hero)).toEqual([]);
  });

  it('is no spell for a fighter, and a subclass from level 3', () => {
    const hero = take(EMPTY_SHEET, 'role', 'Fighter', ['athletics', 'history']);
    expect(said(hero)).toEqual(['species', 'background', 'languages: 3 languages']);
    expect(said({ ...hero, level: 3 })).toContain('subclass');
    expect(said({ ...hero, level: 3, subclass: 'My own' })).not.toContain('subclass');
  });

  it('takes a name written by hand as a choice, and never waits for a hidden list', () => {
    const own = { species: 'Android', role: 'Trooper', background: 'Stowaway', level: 5 };
    expect(said(sheet(own))).toEqual(['languages: 3 languages']);
    const hidden = ['species', 'roles', 'backgrounds', 'languages', 'spells'];
    expect(said(EMPTY_SHEET, hidden)).toEqual([]);
    expect(said(sheet({ role: 'Cleric', skills: skilled('history', 'medicine') }), hidden)).toEqual(
      [],
    );
  });

  it('is a subclass of an invented class only when there is one', () => {
    const role: OwnChoice = {
      id: 'soldier',
      kind: 'role',
      content: { ...EMPTY_CHOICE, name: 'Trooper' },
    };
    const subclass: OwnChoice = {
      id: 'sniper',
      kind: 'subclass',
      content: { ...EMPTY_CHOICE, name: 'Sniper', role: 'Trooper' },
    };
    const trooper = sheet({ role: 'Trooper', level: 4 });
    expect(said(trooper, [], allChoices(EN, [role]))).not.toContain('subclass');
    expect(said(trooper, [], allChoices(EN, [role, subclass]))).toContain('subclass');
  });
});

describe('the skills still to choose', () => {
  /** Counts them for an elf cleric, with or without a background. */
  const left = (skills: Partial<Record<Skill, 1 | 2>>, background = '') => {
    const elf = sheet({ species: 'Elf', role: 'Cleric', background, skills });
    return skillsLeft(elf, chosenOn(elf, EN));
  };

  it('are counted where they can be taken', () => {
    expect(left({})).toEqual({ species: 1, role: 2 });
    expect(left(skilled('history', 'medicine'))).toEqual({ species: 1 });
    expect(left(skilled('survival'))).toEqual({ role: 2 });
    // Insight suits both: it goes to the cleric, since only the elf can take perception.
    expect(left(skilled('insight', 'perception'))).toEqual({ role: 1 });
    expect(left(skilled('insight', 'perception', 'history'))).toEqual({});
  });

  it('do not count twice those of the background', () => {
    expect(left(skilled('insight', 'religion'), 'Acolyte')).toEqual({ species: 1, role: 2 });
    expect(left(skilled('insight', 'religion', 'history'), 'Acolyte')).toEqual({
      species: 1,
      role: 1,
    });
  });

  it('are never asked for a background of which only the name was written', () => {
    const hero = writeName(EMPTY_SHEET, { kind: 'background', name: 'Acolyte' });
    expect(skillsLeft(hero, chosenOn(hero, EN))).toEqual({});
  });

  it('leave alone who has as many from somewhere else', () => {
    expect(left(skilled('arcana', 'stealth', 'nature'))).toEqual({});
  });
});

describe('the spells still to choose', () => {
  it('count apart those without limit', () => {
    const spell = readySpells('en').find(({ level }) => level === 1)!;
    const wizard = sheet({ role: 'Wizard', level: 1 });
    expect(spellsLeft(wizard, chosenOn(wizard, EN))).toBe(7);
    const four = [1, 2, 3, 4, 5].reduce((one) => addSpell(one, spell), wizard);
    expect(spellsLeft(four, chosenOn(four, EN))).toBe(3);
  });
});

describe('the next step', () => {
  const waits = waitsOf(take(EMPTY_SHEET, 'species', 'Dwarf'), EN, []);

  it.each([
    ['species', 'role'],
    ['role', 'background'],
    ['background', 'languages'],
    ['languages', 'role'],
    ['spells', 'role'],
  ] as [CreationStep, CreationStep][])('after %s is %s', (from, to) =>
    expect(stepAfter(waits, from)).toBe(to),
  );

  it('is nothing once all is done', () => expect(stepAfter({}, 'spells')).toBeNull());

  it('is told on the sheet only when the lists began the character', () => {
    /** Says where a sheet goes on. */
    const resume = (from: Sheet, choices = EN) =>
      stepToResume(from, choices, waitsOf(from, choices, []));
    const begun = take(EMPTY_SHEET, 'species', 'Dwarf');
    expect(resume(begun)).toBe('role');
    expect(resume(take(begun, 'role', 'Cleric'))).toBe('background');
    expect(resume(take(take(begun, 'role', 'Cleric'), 'background', 'Acolyte'))).toBeNull();
    expect(resume(take(EMPTY_SHEET, 'background', 'Acolyte'))).toBe('species');
    expect(resume(EMPTY_SHEET)).toBeNull();
    // Copied by hand: the names are those of the lists, the texts are not.
    const copied = { species: 'Dwarf', role: 'Cleric', features: 'Darkvision 120 ft', level: 2 };
    expect(resume(sheet(copied))).toBeNull();
    const elf = ready('species', 'Elf');
    const drow = withLineage(elf, elf.lineages!.options[0]!, 'cha');
    expect(resume(fill(EMPTY_SHEET, drow, EN))).toBe('role');
    const french = fill(EMPTY_SHEET, named(FR, 'species', 'Nain')!, FR);
    expect(resume(french, FR)).toBe('role');
  });
});
