import { type Chosen, plain } from './choices.ts';
import type { Both } from './both.ts';
import type { Sheet } from './sheet.ts';

/** The languages of the free rules that anyone may know. */
export const COMMON_LANGUAGES = [
  ['Common', 'Commun'],
  ['Common Sign Language', 'Langue des signes'],
  ['Draconic', 'Draconique'],
  ['Dwarvish', 'Nain'],
  ['Elvish', 'Elfique'],
  ['Giant', 'Géant'],
  ['Gnomish', 'Gnome'],
  ['Goblin', 'Gobelin'],
  ['Halfling', 'Halfelin'],
  ['Orc', 'Orc'],
] as const satisfies readonly Both[];

/** Those that few people speak: secret languages, and those of other worlds. */
export const RARE_LANGUAGES = [
  ['Abyssal', 'Abyssal'],
  ['Celestial', 'Céleste'],
  ['Deep Speech', 'Profond'],
  ['Druidic', 'Druidique'],
  ['Infernal', 'Infernal'],
  ['Primordial', 'Primordial'],
  ['Sylvan', 'Sylvestre'],
  ['Thieves’ Cant', 'Argot des voleurs'],
  ['Undercommon', 'Commun des profondeurs'],
] as const satisfies readonly Both[];

/** Common and two others, whoever the character is. */
const AT_START = 3;

/** The classes that know more languages, from a level: how many in all, the secret one of the class included. */
const FROM_ROLES = {
  'role.druid': { level: 1, count: 1 },
  'role.ranger': { level: 2, count: 2 },
  'role.rogue': { level: 1, count: 2 },
} as const;
export type LanguageRole = keyof typeof FROM_ROLES;

/** What separates two languages in a text written by hand; a comma between brackets does not. */
const BETWEEN = /\s*(?:[,;\n]|\s(?:and|et|&)\s)\s*(?![^()]*\))/giu;

interface Spoken {
  readonly name: string;
  /** Where it starts and ends in the text. */
  readonly from: number;
  readonly to: number;
}

/** Finds each language of a text, with its place in it. */
function spokenIn(text: string): Spoken[] {
  const found: Spoken[] = [];
  let from = 0;
  for (const { index, 0: separator } of [
    ...text.matchAll(BETWEEN),
    { index: text.length, 0: '' },
  ]) {
    const name = text.slice(from, index).trim();
    if (name) found.push({ name, from, to: index });
    from = index + separator.length;
  }
  return found;
}

/** Writes a language to compare it: « l’elfique (lu seulement). » is Elvish. */
function bare(name: string): string {
  return plain(name)
    .replace(/\(.*$/u, '')
    .replace(/^(?:l'|le |la )/u, '')
    .replace(/[\s.]+$/u, '');
}

/** Lists the languages written on a sheet, as they were written. */
export function languagesOn({ languages }: Pick<Sheet, 'languages'>): string[] {
  return spokenIn(languages).map(({ name }) => name);
}

/** Finds a language among those of a sheet, whatever its translation: its place, or -1. */
export function languageAt(sheet: Pick<Sheet, 'languages'>, names: readonly string[]): number {
  const wanted = names.map(bare);
  return languagesOn(sheet).findIndex((name) => wanted.includes(bare(name)));
}

/** Adds a language after those already written, on its own line when they are. */
export function addLanguage(sheet: Sheet, name: string): Sheet {
  const before = sheet.languages.replace(/[\s,;.]+$/u, '');
  if (!before) return { ...sheet, languages: name };
  return { ...sheet, languages: `${before}${/\n/u.test(before) ? '\n' : ', '}${name}` };
}

/** Takes one language off, and leaves everything else as it was written. */
export function removeLanguage(sheet: Sheet, at: number): Sheet {
  const all = spokenIn(sheet.languages);
  const [gone, next] = [all[at], all[at + 1]];
  if (!gone) return sheet;
  const text = sheet.languages;
  const languages = next
    ? text.slice(0, gone.from) + text.slice(next.from)
    : text.slice(0, all[at - 1]?.to ?? gone.from) + text.slice(gone.to);
  return { ...sheet, languages };
}

/** Tells which class of the character knows more languages at its level, if it does. */
export function languageRole({ level }: Sheet, { role }: Chosen): LanguageRole | null {
  const id = role?.id as LanguageRole;
  const more = FROM_ROLES[id];
  return more && (level ?? 1) >= more.level ? id : null;
}

/** Counts the languages that the free rules still leave to choose. */
export function languagesLeft(sheet: Sheet, chosen: Chosen): number {
  const role = languageRole(sheet, chosen);
  const allowed = AT_START + (role ? FROM_ROLES[role].count : 0);
  return Math.max(0, allowed - languagesOn(sheet).length);
}
