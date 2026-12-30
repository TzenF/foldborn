import { describe, expect, it } from 'vitest';
import {
  powersIn,
  readRecharge,
  sentences,
  BONUSES,
  EMPTY_SHEET,
  type Sheet,
  addLine,
  changeHp,
  changeLine,
  changeMaxHp,
  changeMaxSlots,
  completeSheet,
  computed,
  correct,
  removeLine,
  signed,
  spendSlot,
  totalWeight,
  trainSave,
  trainSkill,
  valueOf,
} from '../src/sheet.ts';

/** The sheet of the trials: level 5, dexterity 17. */
const WREN: Sheet = {
  ...EMPTY_SHEET,
  level: 5,
  abilities: { str: 8, dex: 17, con: 14, int: 13, wis: 12, cha: 15 },
  saves: ['dex', 'int'],
  skills: { stealth: 2, perception: 1 },
  spellAbility: 'int',
};

describe('what a sheet works out', () => {
  it.each([
    [15, '+2'],
    [8, '−1'],
    [10, '+0'],
    [1, '−5'],
    [null, ''],
  ])('writes a score of %s as "%s"', (dex, expected) => {
    const sheet = { ...EMPTY_SHEET, abilities: { ...EMPTY_SHEET.abilities, dex } };
    expect(signed(valueOf(sheet, 'mod.dex'))).toBe(expected);
    expect(signed(valueOf(sheet, 'initiative'))).toBe(expected);
    expect(signed(valueOf(sheet, 'skill.stealth'))).toBe(expected);
  });

  it.each([
    [1, 2],
    [4, 2],
    [5, 3],
    [20, 6],
    [null, null],
  ])('at level %s, is worth %s when trained', (level, expected) => {
    expect(valueOf({ ...EMPTY_SHEET, level }, 'proficiency')).toBe(expected);
  });

  it('adds training to the saves and the skills, twice for expertise', () => {
    expect(valueOf(WREN, 'save.dex')).toBe(6);
    expect(valueOf(WREN, 'save.str')).toBe(-1);
    expect(valueOf(WREN, 'skill.stealth')).toBe(9);
    expect(valueOf(WREN, 'skill.acrobatics')).toBe(3);
    expect(valueOf(WREN, 'passive')).toBe(14);
    expect([valueOf(WREN, 'spellDc'), valueOf(WREN, 'spellAttack')]).toEqual([12, 4]);
  });

  it('stays empty where something is missing, without stopping the rest', () => {
    const sheet = { ...WREN, level: null };
    expect(valueOf(sheet, 'skill.stealth')).toBeNull();
    expect(valueOf(sheet, 'skill.acrobatics')).toBe(3);
    expect(BONUSES.map((bonus) => valueOf(EMPTY_SHEET, bonus)).every((v) => v === null)).toBe(true);
  });
});

describe('a number corrected by hand', () => {
  it('replaces the calculation, then gives it back', () => {
    const corrected = correct(WREN, 'skill.stealth', 11);
    expect(valueOf(corrected, 'skill.stealth')).toBe(11);
    expect(computed(corrected, 'skill.stealth')).toBe(9);
    const back = correct(corrected, 'skill.stealth', null);
    expect(valueOf(back, 'skill.stealth')).toBe(9);
    expect(back.corrected).toEqual({});
  });

  it('is not a correction when it is what the sheet already says', () => {
    expect(correct(WREN, 'skill.stealth', 9).corrected).toEqual({});
  });

  it('counts in what depends on it', () => {
    const sheet = correct(WREN, 'mod.wis', 4);
    expect(valueOf(sheet, 'skill.perception')).toBe(7);
    expect(valueOf(sheet, 'passive')).toBe(17);
  });
});

describe('what changes on a sheet', () => {
  it('goes from untrained to trained to expert and back', () => {
    const once = trainSkill(EMPTY_SHEET, 'arcana');
    const twice = trainSkill(once, 'arcana');
    expect([once.skills, twice.skills]).toEqual([{ arcana: 1 }, { arcana: 2 }]);
    expect(trainSkill(twice, 'arcana').skills).toEqual({});
    expect(trainSave(trainSave(EMPTY_SHEET, 'con'), 'con').saves).toEqual([]);
  });

  it('fills the hit points with their maximum, and keeps the wounds', () => {
    const fresh = changeMaxHp(EMPTY_SHEET, 38);
    expect(fresh.hp).toBe(38);
    const hurt = changeHp(fresh, -14);
    expect(changeMaxHp(hurt, 45).hp).toBe(24);
    expect(changeMaxHp(hurt, 20).hp).toBe(20);
    expect([changeHp(hurt, -99).hp, changeHp(hurt, 99).hp]).toEqual([0, 38]);
  });

  it('never spends more slots than there are', () => {
    const two = changeMaxSlots(EMPTY_SHEET, 3, 2);
    const spent = [1, 2, 3].reduce((sheet) => spendSlot(sheet, 3, 1), two);
    expect(spent.slots[2]).toEqual({ max: 2, used: 2 });
    expect(changeMaxSlots(spent, 3, 1).slots[2]).toEqual({ max: 1, used: 1 });
    expect(spendSlot(two, 3, -1).slots[2]).toEqual({ max: 2, used: 0 });
  });

  it('adds, changes and removes the lines the reader invents', () => {
    const one = addLine(EMPTY_SHEET, 'extras', { name: 'Oxygen' });
    const two = addLine(one, 'extras');
    const changed = changeLine(two, 'extras', 0, { value: '40 minutes' });
    expect(changed.extras).toEqual([
      { name: 'Oxygen', value: '40 minutes' },
      { name: '', value: '' },
    ]);
    expect(removeLine(changed, 'extras', 1).extras).toHaveLength(1);
  });

  it('weighs what is carried', () => {
    const item = { name: 'Bolts', magic: false, secret: false, hides: '' };
    const items = [
      { ...item, quantity: 20, weight: 0.1 },
      { ...item, quantity: null, weight: 1.5 },
      { ...item, quantity: 3, weight: null },
    ];
    expect(totalWeight({ ...EMPTY_SHEET, items })).toBe(3.5);
  });

  it('completes a sheet saved before a part existed', () => {
    expect(completeSheet({ level: 3 })).toEqual({ ...EMPTY_SHEET, level: 3 });
  });
});

describe('the note of an attack', () => {
  it.each([
    ['plus 2d6 de poison', 'plus 2d6 de poison', null],
    ['Entravé (CA 10, 5 PV). Recharge 5-6', 'Entravé (CA 10, 5 PV).', 5],
    ['Recharge 6', '', 6],
    ['DC 13 (Recharge 4–6)', 'DC 13', 4],
    ['recharge 5 à 6, cône', 'cône', 5],
    ['Se recharge à la lumière', 'Se recharge à la lumière', null],
    ['Recharge 1d6 par heure', 'Recharge 1d6 par heure', null],
    ['Recharge 2 fois par jour', 'Recharge 2 fois par jour', null],
    ['Recharge 6 heures', 'Recharge 6 heures', null],
  ])('says when a power comes back: %s', (written, note, recharge) => {
    expect(readRecharge(written)).toEqual({ note, recharge });
  });

  it('lists the abilities, with a name only when the line has one', () => {
    const written = [
      'Amphibious. It breathes air and water.',
      '',
      '  It casts a spell and claws once per turn. Then it dives.',
      'Darkvision.',
      'Rage (2/long rest). Half damage from weapons.',
    ].join('\n');
    expect(powersIn(written, '', 'Alert. +2 to initiative.')).toEqual([
      { name: 'Amphibious.', text: 'It breathes air and water.' },
      { name: '', text: 'It casts a spell and claws once per turn. Then it dives.' },
      { name: '', text: 'Darkvision.' },
      { name: 'Rage (2/long rest).', text: 'Half damage from weapons.' },
      { name: 'Alert.', text: '+2 to initiative.' },
    ]);
    expect(powersIn('', ' ')).toEqual([]);
  });

  it('becomes sentences, and nothing when it is empty', () => {
    expect(sentences('À 1,50 m', 'plus 2d6 de poison')).toBe('À 1,50 m. Plus 2d6 de poison.');
    expect(sentences('5 ft.', '')).toBe('5 ft.');
    expect(sentences('', ' ')).toBe('');
  });
});
