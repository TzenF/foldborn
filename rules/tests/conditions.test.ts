import { describe, expect, it } from 'vitest';
import {
  CONDITIONS,
  conditionOf,
  isHeld,
  losesSpell,
  plainState,
  spellBonus,
  spellRoll,
} from '../src/conditions.ts';
import { EMPTY_SHEET } from '../src/sheet.ts';

/** Gives a pawn these states. */
const having = (...names: string[]) => ({ states: names.map((name) => ({ name, rounds: null })) });

describe('the states of the rules', () => {
  it.each([
    ['À terre', 'prone'],
    ['a  TERRE ', 'prone'],
    ['Empoisonnée', 'poisoned'],
    ['Paralysés', 'paralyzed'],
    ['Paralysées', 'paralyzed'],
    ['Paralysed', 'paralyzed'],
    ['Épuisement 3', 'exhausted'],
    ['Étourdi', 'stunned'],
    ['Pétrifiée', 'petrified'],
    ['Inconsciente', 'unconscious'],
    ['Unconscious', 'unconscious'],
    ['Invisible', 'invisible'],
  ])('are recognised however they are written: %s', (name, key) => {
    expect(conditionOf(name)).toBe(key);
  });

  it('are never mistaken for an invented one', () => {
    for (const name of ['Gelé', 'Terrifié par le phare', 'Hé', 'e', '3', ''])
      expect(conditionOf(name)).toBeNull();
    expect(plainState('Gelée')).toBe(plainState('gelés'));
  });

  it('hold a pawn where it is, or end its spell, as the rules of 2024 say', () => {
    const held = CONDITIONS.filter((key) =>
      isHeld(having(key === 'exhausted' ? 'Exhaustion' : key)),
    );
    expect(held).toEqual(['grappled', 'paralyzed', 'petrified', 'restrained', 'unconscious']);
    const broken = CONDITIONS.filter((key) => losesSpell(having(key)));
    expect(broken).toEqual(['incapacitated', 'paralyzed', 'petrified', 'stunned', 'unconscious']);
    expect(isHeld(having('Poisoned', 'Entravée'))).toBe(true);
    expect(isHeld(having())).toBe(false);
  });
});

describe('the roll that keeps a spell going', () => {
  it.each([
    [1, 10],
    [21, 10],
    [22, 11],
    [23, 11],
    [45, 22],
    [60, 30],
    [200, 30],
  ])('after %i points must reach %i', (damage, roll) => {
    expect(spellRoll(damage)).toBe(roll);
  });

  it('counts the constitution of the sheet, or nothing when it does not say', () => {
    const sheet = {
      ...EMPTY_SHEET,
      level: 5,
      abilities: { ...EMPTY_SHEET.abilities, con: 14 },
    };
    expect(spellBonus(sheet)).toBe(2);
    expect(spellBonus({ ...sheet, saves: ['con'] })).toBe(5);
    expect(spellBonus(EMPTY_SHEET)).toBeNull();
  });
});
