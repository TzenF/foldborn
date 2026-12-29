import { describe, expect, it } from 'vitest';
import { chosenOn } from '../src/choices.ts';
import {
  COMMON_LANGUAGES,
  RARE_LANGUAGES,
  addLanguage,
  languageAt,
  languageRole,
  languagesLeft,
  languagesOn,
  removeLanguage,
} from '../src/languages.ts';
import { readyChoices } from '../src/ready.ts';
import { EMPTY_SHEET, type Sheet } from '../src/sheet.ts';

/** Gives a sheet with these languages. */
const speaking = (languages: string, more: Partial<Sheet> = {}): Sheet => ({
  ...EMPTY_SHEET,
  ...more,
  languages,
});

describe('the languages of a character', () => {
  it('offers the 19 of the free rules, each once in each language', () => {
    expect([COMMON_LANGUAGES.length, RARE_LANGUAGES.length]).toEqual([10, 9]);
    for (const at of [0, 1] as const) {
      const names = [...COMMON_LANGUAGES, ...RARE_LANGUAGES].map((names) => names[at]);
      expect(new Set(names).size).toBe(19);
    }
  });

  it.each([
    ['', []],
    [' \n ', []],
    ['Commun', ['Commun']],
    ['Commun, elfique et nain', ['Commun', 'elfique', 'nain']],
    ['Common; Elvish and Orc,', ['Common', 'Elvish', 'Orc']],
    ['Commun\nElfique (lu, pas parlé)\n', ['Commun', 'Elfique (lu, pas parlé)']],
    ['Langue des signes, commun des profondeurs', ['Langue des signes', 'commun des profondeurs']],
    ['Étrusque', ['Étrusque']],
  ])('reads %j', (text, names) => expect(languagesOn(speaking(text))).toEqual(names));

  it('recognizes a language in both languages, with an article or a note', () => {
    const sheet = speaking('Le commun, l’ELFIQUE (lu seulement), Dwarvish.');
    expect(languageAt(sheet, ['Common', 'Commun'])).toBe(0);
    expect(languageAt(sheet, ['Elvish', 'Elfique'])).toBe(1);
    expect(languageAt(sheet, ['Dwarvish', 'Nain'])).toBe(2);
    expect(languageAt(sheet, ['Undercommon', 'Commun des profondeurs'])).toBe(-1);
  });

  it.each([
    ['', 'Orc'],
    ['Commun', 'Commun, Orc'],
    ['Commun et elfique.', 'Commun et elfique, Orc'],
    ['Commun\nElfique\n', 'Commun\nElfique\nOrc'],
  ])('adds one after %j', (before, after) =>
    expect(addLanguage(speaking(before), 'Orc').languages).toBe(after),
  );

  it.each([
    ['Commun, elfique et nain', 0, 'elfique et nain'],
    ['Commun, elfique et nain', 1, 'Commun, nain'],
    ['Commun, elfique et nain', 2, 'Commun, elfique'],
    ['Commun\nLe patois, celui du port\nOrc', 3, 'Commun\nLe patois, celui du port'],
    ['Commun', 0, ''],
    ['Commun', 4, 'Commun'],
  ])('leaves the rest of %j as it was written without number %i', (before, at, after) =>
    expect(removeLanguage(speaking(before), at).languages).toBe(after),
  );

  it('adds then removes without a trace', () => {
    const sheet = speaking('Commun et le patois du port (à peine)');
    expect(removeLanguage(addLanguage(sheet, 'Nain'), 2)).toEqual(sheet);
  });

  it.each([
    ['Fighter', 1, null, 3],
    ['Druid', 1, 'role.druid', 4],
    ['Ranger', 1, null, 3],
    ['Ranger', 2, 'role.ranger', 5],
    ['Roublarde', null, 'role.rogue', 5],
    ['Sailor', 5, null, 3],
  ])('knows what a %s of level %s may choose', (role, level, from, count) => {
    const choices = readyChoices('en');
    const sheet = speaking('', { role, level });
    const chosen = chosenOn(sheet, choices);
    expect(languageRole(sheet, chosen)).toBe(from);
    expect(languagesLeft(sheet, chosen)).toBe(count);
    expect(languagesLeft({ ...sheet, languages: 'Common, Elvish' }, chosen)).toBe(count - 2);
    expect(languagesLeft({ ...sheet, languages: 'a, b, c, d, e, f, g' }, chosen)).toBe(0);
  });
});
