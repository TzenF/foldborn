import { describe, expect, it } from 'vitest';
import { fill } from '../src/choices.ts';
import { readyChoices } from '../src/ready.ts';
import { beforeRest, canRest, restBonus, restOf, slotsLeft, toReread } from '../src/rest.ts';
import { EMPTY_SHEET, type Sheet } from '../src/sheet.ts';

const EN = readyChoices('en');
const FR = readyChoices('fr');
/** Two slots of level 1 spent out of four, and one of level 2 out of two. */
const SPENT = EMPTY_SHEET.slots.map((slot, at) =>
  at === 0 ? { max: 4, used: 2 } : at === 1 ? { max: 2, used: 1 } : slot,
);

/** Writes the sheet of someone hurt, at level 3, with 14 in constitution. */
function hurt(part: Partial<Sheet> = {}): Sheet {
  return {
    ...EMPTY_SHEET,
    level: 3,
    abilities: { ...EMPTY_SHEET.abilities, con: 14 },
    maxHp: 25,
    hp: 9,
    hitDiceLeft: 3,
    ...part,
  };
}

describe('a short rest', () => {
  it('gives back the dice rolled and the constitution once per die, up to the maximum', () => {
    expect(restBonus(hurt(), 2)).toBe(4);
    const after = restOf(hurt(), 'short', EN, { dice: 2, total: 11 });
    expect(after).toMatchObject({ hp: 24, hitDiceLeft: 1 });
    expect(restOf(hurt(), 'short', EN, { dice: 3, total: 30 })).toMatchObject({
      hp: 25,
      hitDiceLeft: 0,
    });
  });

  it('changes nothing for who rolls nothing', () => {
    const sheet = hurt({ tempHp: 4, slots: SPENT });
    expect(restOf(sheet, 'short', EN)).toEqual(beforeRest(sheet));
  });

  it('gives back at least one point per die, and never takes any', () => {
    const weak = hurt({ abilities: { ...EMPTY_SHEET.abilities, con: 1 } });
    expect(restOf(weak, 'short', EN, { dice: 2, total: 3 }).hp).toBe(11);
    expect(restOf(hurt({ hp: 30 }), 'short', EN, { dice: 1, total: 3 }).hp).toBe(30);
  });

  it('counts from the level when the dice were never counted, and leaves alone what it ignores', () => {
    const rolled = { dice: 1, total: 5 };
    expect(restOf(hurt({ hitDiceLeft: null }), 'short', EN, rolled).hitDiceLeft).toBe(2);
    const unknown = hurt({ hitDiceLeft: null, level: null, hp: null, maxHp: null });
    expect(restOf(unknown, 'short', EN, rolled)).toMatchObject({ hitDiceLeft: null, hp: null });
  });

  it('gives back the slots of a warlock, and of nobody else', () => {
    const warlock = hurt({ role: 'Occultiste', slots: SPENT });
    expect(slotsLeft(restOf(warlock, 'short', FR))).toEqual({ left: 6, max: 6 });
    const wizard = hurt({ role: 'Magicien', slots: SPENT });
    expect(slotsLeft(restOf(wizard, 'short', FR))).toEqual({ left: 3, max: 6 });
  });
});

describe('a long rest', () => {
  it('gives back everything', () => {
    const tired = hurt({ tempHp: 5, hitDiceLeft: 1, deathFailures: 2, slots: SPENT });
    const after = restOf(tired, 'long', EN);
    expect(after).toMatchObject({
      hp: 25,
      tempHp: null,
      hitDiceLeft: 3,
      deathSuccesses: 0,
      deathFailures: 0,
    });
    expect(slotsLeft(after)).toEqual({ left: 6, max: 6 });
  });

  it('writes nothing in the boxes left empty', () => {
    expect(restOf(EMPTY_SHEET, 'long', EN)).toEqual(beforeRest(EMPTY_SHEET));
    expect(slotsLeft(EMPTY_SHEET)).toBeNull();
  });
});

describe('who can rest', () => {
  it('is anyone with a hit point left, even when the sheet does not say', () => {
    expect(canRest(hurt())).toBe(true);
    expect(canRest(hurt({ hp: null }))).toBe(true);
    expect(canRest(EMPTY_SHEET)).toBe(true);
    expect(canRest(hurt({ hp: 0 }))).toBe(false);
  });
});

describe('what to read again', () => {
  /** Writes the features of a class and a species at level 3. */
  const features = (role: string, species: string, choices = FR) => {
    const find = (id: string) => choices.find((choice) => choice.id === id)!;
    const sheet = fill({ ...EMPTY_SHEET, level: 3 }, find(species), choices);
    return fill(sheet, find(role), choices);
  };

  it('is what the features say of each rest', () => {
    const brann = features('role.fighter', 'species.human');
    expect(toReread(brann, 'short')).toEqual(['Second souffle', 'Sursaut d’action']);
    expect(toReread(brann, 'long')).toEqual(['Débrouillard', 'Second souffle', 'Sursaut d’action']);
    const isolde = features('role.wizard', 'species.elf');
    expect(toReread(isolde, 'short')).toEqual(['Restauration arcanique']);
    expect(toReread(isolde, 'long')).not.toContain('Transe');
  });

  it('reads English, and what the reader wrote', () => {
    const orc = features('role.fighter', 'species.orc', EN);
    expect(toReread(orc, 'short')).toContain('Adrenaline Rush');
    expect(toReread(orc, 'short')).not.toContain('Relentless Endurance');
    expect(toReread(orc, 'long')).toContain('Relentless Endurance');
    const own = {
      features:
        'Cri de guerre : une fois par repos\nChance (1 fois / repos long)\nIgnores the rest of the crowd',
      feats: '',
    };
    expect(toReread(own, 'short')).toEqual(['Cri de guerre']);
    expect(toReread(own, 'long')).toEqual(['Cri de guerre', 'Chance']);
  });
});
