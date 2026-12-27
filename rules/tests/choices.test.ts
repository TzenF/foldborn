import { describe, expect, it } from 'vitest';
import {
  type Choice,
  EMPTY_CHOICE,
  EMPTY_SPELL,
  type OwnChoice,
  type SpellChoice,
  addSpell,
  allChoices,
  allSpells,
  belongsTo,
  canCast,
  changedParts,
  chosenOn,
  fill,
  isOffered,
  levelUp,
  magicAt,
  named,
  nextStep,
  raise,
  skillHint,
  spellCountHint,
  spellHint,
  spellOn,
  subclassHint,
  writeName,
} from '../src/choices.ts';
import { readyChoices } from '../src/ready.ts';
import { ABILITIES, EMPTY_SHEET, type Sheet } from '../src/sheet.ts';

const EN = readyChoices('en');
const FR = readyChoices('fr');

/** Finds a ready choice by its key. */
function ready(id: string, choices = EN): Choice {
  return choices.find((choice) => choice.id === id)!;
}

/** Writes a sheet with some boxes filled in. */
function sheet(part: Partial<Sheet> = {}): Sheet {
  return { ...EMPTY_SHEET, ...part };
}

/** Writes the six scores of a sheet. */
function scores(...values: (number | null)[]): Sheet['abilities'] {
  return Object.fromEntries(
    ABILITIES.map((ability, at) => [ability, values[at] ?? null]),
  ) as Sheet['abilities'];
}

const SOLDIER: OwnChoice = {
  id: 'mine',
  kind: 'role',
  content: { ...EMPTY_CHOICE, name: 'Soldat', hitDie: 10 },
};

describe('what a sheet says', () => {
  it('is recognised for a woman too, and when a species is told more closely', () => {
    const written = {
      species: 'Halfeline pied-léger',
      role: 'magicienne',
      subclass: 'Évocatrice',
      background: 'Criminelle',
    };
    const chosen = chosenOn(sheet(written), EN);
    expect(
      [chosen.species, chosen.role, chosen.subclass, chosen.background].map((one) => one?.id),
    ).toEqual(['species.halfling', 'role.wizard', 'subclass.evoker', 'background.criminal']);
    expect(chosenOn(sheet({ species: 'Elfe des bois' }), FR).species?.id).toBe('species.elf');
  });

  it('is left alone when it only looks like something known', () => {
    const written = { species: 'Humanoïde', role: 'Guerrier du futur' };
    const { species, role } = chosenOn(sheet(written), FR);
    expect([species, role]).toEqual([undefined, undefined]);
  });
});

describe('the ready choices', () => {
  it('hold the free rules, complete in both languages', () => {
    for (const choices of [EN, FR]) {
      const count = (kind: string) => choices.filter((choice) => choice.kind === kind).length;
      expect(['species', 'role', 'subclass', 'background'].map(count)).toEqual([9, 12, 12, 4]);
      for (const choice of choices) {
        expect(choice.name && choice.about, choice.id).toBeTruthy();
        expect(choice.gains.every(({ name, text }) => name && text && text.length < 700)).toBe(
          true,
        );
      }
    }
    expect(ready('species.orc', FR)).toMatchObject({ size: 'Moyenne', speed: '9 m' });
  });

  it('give every class its subclass, its level 20 and the six proposed scores', () => {
    for (const role of EN.filter(({ kind }) => kind === 'role')) {
      expect([...role.scores].sort((a, b) => b - a)).toEqual([15, 14, 13, 12, 10, 8]);
      expect(
        EN.filter((choice) => choice.kind === 'subclass' && belongsTo(choice, role, '')),
      ).toHaveLength(1);
      expect(role.gains.some(({ level }) => level === 1)).toBe(true);
      expect(role.skills.length).toBeGreaterThan(role.skillCount);
    }
  });

  it('are recognised in both languages, whatever the capitals', () => {
    expect(named(EN, 'role', ' rôdeur ')?.id).toBe('role.ranger');
    expect(named(FR, 'role', 'RANGER')?.id).toBe('role.ranger');
    expect(named(EN, 'role', 'Soldat')).toBeUndefined();
    expect(named(EN, 'role', '')).toBeUndefined();
  });
});

describe('the choices of the reader', () => {
  const choices = allChoices(EN, [SOLDIER]);

  it('come first, and win over a ready one with the same name', () => {
    expect(choices[0]).toMatchObject({ id: 'mine', own: true, name: 'Soldat' });
    const fighter = { ...SOLDIER, content: { ...EMPTY_CHOICE, name: 'Fighter' } };
    expect(named(allChoices(EN, [fighter]), 'role', 'fighter')?.id).toBe('mine');
  });

  it('can be hidden one by one or all together, and so can the free rules', () => {
    const [soldier, orc, thief] = [choices[0]!, ready('species.orc'), ready('subclass.thief')];
    expect(isOffered(soldier, [])).toBe(true);
    expect(isOffered(soldier, ['mine'])).toBe(false);
    expect(isOffered(soldier, ['own'])).toBe(false);
    expect(isOffered(soldier, ['roles', 'species'])).toBe(true);
    expect(isOffered(orc, ['species'])).toBe(false);
    expect(isOffered(orc, ['own', 'roles'])).toBe(true);
    expect(isOffered(thief, ['roles'])).toBe(false);
    expect(isOffered({ id: 's', own: false }, ['spells'])).toBe(false);
  });

  it('fill in a sheet like the others', () => {
    const filled = fill(sheet({ abilities: scores(10, 10, 14) }), choices[0]!, choices);
    expect(filled).toMatchObject({ role: 'Soldat', level: 1, maxHp: 12, hp: 12, hitDice: '1d10' });
  });
});

describe('filling in a sheet', () => {
  const paladin = ready('role.paladin');

  it('never touches what the reader wrote', () => {
    const before = sheet({
      abilities: scores(17),
      maxHp: 40,
      hp: 12,
      speed: '12 m',
      saves: ['str'],
    });
    const after = fill(before, paladin, EN, {
      scores: paladin.scores,
      skills: ['athletics', 'religion'],
    });
    expect(after.abilities).toEqual(scores(17, 10, 13, 8, 12, 14));
    expect(after).toMatchObject({ maxHp: 40, hp: 12, speed: '12 m', saves: ['str'] });
    expect(after.skills).toEqual({ athletics: 1, religion: 1 });
  });

  it('writes the numbers of the class in the empty boxes', () => {
    const after = fill(sheet(), paladin, EN, { scores: paladin.scores, kit: true });
    expect(after).toMatchObject({
      role: 'Paladin',
      level: 1,
      saves: ['wis', 'cha'],
      hitDice: '1d10',
      hitDiceLeft: 1,
      maxHp: 11,
      hp: 11,
      armor: 18,
      spellAbility: 'cha',
    });
    expect(after.slots[0]).toEqual({ max: 2, used: 0 });
    expect(after.attacks[0]).toMatchObject({
      name: 'Longsword',
      bonus: '+4',
      damage: '1d8 + 2 slashing',
    });
    expect(after.coins.gp).toBe(9);
    expect(after.proficiencies).toBe('Weapons: simple and martial\nArmor: all, shields');
    expect(after.features).toContain('Lay On Hands. Bonus action');
    expect(after.features).not.toContain('Fighting Style');
  });

  it('leaves the equipment and the armor alone unless asked', () => {
    const after = fill(sheet(), paladin, EN, { scores: paladin.scores });
    expect(after).toMatchObject({ items: [], attacks: [], armor: null });
  });

  it('gives the features up to the level of the character, once each', () => {
    const before = sheet({ level: 5, features: 'Lay on hands: 25 points left' });
    const once = fill(before, paladin, EN);
    expect(once.features).toContain('Extra Attack');
    expect(once.features).not.toContain('Aura of Protection');
    expect(once.features.match(/lay on hands/giu)).toHaveLength(1);
    const twice = fill(once, paladin, EN, { kit: true });
    expect(twice.features).toBe(once.features);
    expect(fill(twice, paladin, EN, { kit: true })).toEqual(twice);
  });

  it('does not take a feature for another one that starts alike', () => {
    const after = fill(sheet({ features: 'Rage persistante' }), ready('role.barbarian', FR), FR);
    expect(after.features).toContain('Rage. Action bonus');
  });

  it('brings up to date what it had worked out, not what the reader corrected', () => {
    const first = fill(sheet(), paladin, EN, { scores: paladin.scores, kit: true });
    const dwarf = fill(first, ready('species.dwarf'), EN);
    expect(dwarf.maxHp).toBe(12);
    const stronger = raise(dwarf, { str: 2, con: 1 }, EN);
    expect(stronger).toMatchObject({ maxHp: 13, hp: 13 });
    expect(stronger.attacks[0]).toMatchObject({ bonus: '+5', damage: '1d8 + 3 slashing' });
    expect(raise({ ...dwarf, maxHp: 30 }, { con: 1 }, EN).maxHp).toBe(30);
  });

  it('writes only the name when asked', () => {
    const before = sheet({ level: 3 });
    const after = writeName(before, paladin);
    expect(changedParts(before, after)).toEqual(['role']);
  });

  it('raises no ability above 20, nor one still empty', () => {
    expect(raise(sheet({ abilities: scores(19) }), { str: 2, dex: 1 }, EN).abilities).toEqual(
      scores(20),
    );
  });
});

describe('magic', () => {
  it('follows the tables of the free rules', () => {
    expect(magicAt('wizard', 1)).toMatchObject({ cantrips: 3, prepared: 4, highest: 1 });
    expect(magicAt('wizard', 20)?.slots).toEqual([4, 3, 3, 3, 3, 2, 2, 1, 1]);
    expect(magicAt('paladin', 1)).toMatchObject({ cantrips: 0, prepared: 2, highest: 1 });
    expect(magicAt('ranger', 9)?.slots.slice(0, 4)).toEqual([4, 3, 2, 0]);
    expect(magicAt('warlock', 5)?.slots.slice(0, 4)).toEqual([0, 0, 2, 0]);
    expect(magicAt('warlock', 17)).toMatchObject({ highest: 9, prepared: 14 });
    expect(magicAt('warlock', 10)?.highest).toBe(5);
    expect(magicAt('bard', 10)?.cantrips).toBe(4);
    expect(magicAt(null, 5)).toBeNull();
  });
});

describe('the next level', () => {
  const paladin = ready('role.paladin');
  const first = fill(sheet(), paladin, EN, { scores: paladin.scores, kit: true });

  it('says what it brings', () => {
    expect(nextStep(first, EN)).toMatchObject({
      level: 2,
      hp: { die: 10, average: 7, more: 1 },
      slots: [],
      subclass: false,
      better: false,
    });
    const third = nextStep({ ...first, level: 2 }, EN)!;
    expect(third).toMatchObject({ subclass: true, slots: [{ level: 1, from: 2, to: 3 }] });
    expect(third.gains.map(({ name }) => name)).toEqual(['Channel Divinity']);
    expect(nextStep({ ...first, level: 3 }, EN)?.better).toBe(true);
    expect(nextStep({ ...first, level: 20 }, EN)).toBeNull();
  });

  it('brings the features of the subclass too', () => {
    const seventh = nextStep({ ...first, level: 6, subclass: 'Serment de dévotion' }, EN)!;
    expect(seventh).toMatchObject({ subclass: false });
    expect(seventh.gains.map(({ name }) => name)).toEqual(['Aura of Devotion']);
  });

  it('writes the level, the hit points, the dice, the slots and the features', () => {
    const hurt = { ...first, level: 2, maxHp: 18, hp: 10, hitDice: '2d10', hitDiceLeft: 1 };
    const after = levelUp(hurt, EN, 5);
    expect(after).toMatchObject({ level: 3, maxHp: 23, hp: 15, hitDice: '3d10', hitDiceLeft: 2 });
    expect(after.slots[0]!.max).toBe(3);
    expect(after.features).toContain('Channel Divinity');
  });

  it('raises the abilities, and the hit points of the levels before with the constitution', () => {
    const third = { ...first, level: 3, maxHp: 25, hp: 25 };
    const after = levelUp(third, EN, 7, { con: 1, str: 1 });
    expect(after.abilities).toEqual(scores(16, 10, 14, 8, 12, 14));
    expect(after.maxHp).toBe(25 + 7 + 4);
    expect(after.attacks[0]).toMatchObject({ bonus: '+5' });
    expect(after.features).not.toContain('Ability Score Improvement');
  });

  it('works without a known class', () => {
    const own = sheet({ role: 'Colporteur', level: 1, maxHp: 8, hp: 8 });
    expect(nextStep(own, EN)).toMatchObject({ level: 2, gains: [], hp: null });
    expect(levelUp(own, EN, 5)).toMatchObject({ level: 2, maxHp: 13 });
  });
});

describe('spells', () => {
  /** Writes a spell of the lists. */
  const spell = (part: Partial<SpellChoice>): SpellChoice => ({
    ...EMPTY_SPELL,
    id: 's',
    own: false,
    name: 'Fireball',
    level: 3,
    names: ['Fireball', 'Boule de feu'],
    roles: ['sorcerer', 'wizard'],
    ...part,
  });

  it('are taken by their class, or by one the reader made', () => {
    const wizard = ready('role.wizard');
    expect(canCast(spell({}), wizard)).toBe(true);
    expect(canCast(spell({}), ready('role.fighter'))).toBe(false);
    const soldier = allChoices(EN, [SOLDIER])[0]!;
    expect(canCast(spell({ roles: ['soldat'] }), soldier)).toBe(true);
    expect(canCast(spell({}), { ...soldier, casting: 'wizard' })).toBe(true);
  });

  it('are found on a sheet in either language', () => {
    const with_ = addSpell(sheet(), spell({ name: 'Boule de feu' }));
    expect(with_.spells[0]).toMatchObject({ name: 'Boule de feu', level: 3, secret: false });
    expect(spellOn(with_, spell({}))).toBe(0);
    expect(spellOn(with_, spell({ names: ['Shield'] }))).toBe(-1);
  });

  it('put those of the reader with the others, by level', () => {
    const own: OwnChoice = { id: 'o', kind: 'spell', content: { ...EMPTY_SPELL, name: 'Zap' } };
    expect(allSpells([spell({})], [own, SOLDIER]).map(({ name }) => name)).toEqual([
      'Zap',
      'Fireball',
    ]);
  });

  it('come with a word when they leave the rules, never for an unknown class', () => {
    const wizard = ready('role.wizard');
    expect(spellHint(sheet({ level: 5 }), spell({}), wizard)).toBeNull();
    expect(spellHint(sheet({ level: 4 }), spell({}), wizard)).toEqual({
      kind: 'spellLevel',
      highest: 2,
    });
    expect(spellHint(sheet({ level: 9 }), spell({}), ready('role.cleric'))).toEqual({
      kind: 'spellClass',
    });
    expect(spellHint(sheet(), spell({}), undefined)).toBeNull();
    const many = Array.from({ length: 5 }).reduce<Sheet>(
      (all) => addSpell(all, spell({ level: 1 })),
      sheet(),
    );
    expect(spellCountHint(many, wizard)).toEqual({ kind: 'prepared', taken: 5, allowed: 4 });
    expect(spellCountHint(many, undefined)).toBeNull();
  });
});

describe('the words about the rules', () => {
  it('say when there are too many skills', () => {
    expect(skillHint(ready('role.paladin'), 3)).toEqual({ kind: 'skills', taken: 3, allowed: 2 });
    expect(skillHint(ready('role.paladin'), 2)).toBeNull();
    expect(skillHint(allChoices(EN, [SOLDIER])[0]!, 9)).toBeNull();
  });

  it('say when a subclass comes too early or belongs to another class', () => {
    const devotion = ready('subclass.devotion');
    expect(subclassHint(sheet({ role: 'Paladin' }), devotion, EN)).toEqual({
      kind: 'subclassLevel',
    });
    expect(subclassHint(sheet({ role: 'Paladin', level: 3 }), devotion, EN)).toBeNull();
    expect(subclassHint(sheet({ role: 'Mage', level: 3 }), devotion, EN)).toEqual({
      kind: 'otherClass',
    });
    expect(subclassHint(sheet(), devotion, EN)).toBeNull();
    expect(chosenOn(sheet({ role: 'paladin' }), EN).role?.id).toBe('role.paladin');
  });
});
