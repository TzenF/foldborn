import type { Pawn } from './map-state.ts';
import { type Sheet, valueOf } from './sheet.ts';

/** The fifteen states that the rules of the game describe (SRD 5.2.1). */
export const CONDITIONS = [
  'blinded',
  'charmed',
  'deafened',
  'exhausted',
  'frightened',
  'grappled',
  'incapacitated',
  'invisible',
  'paralyzed',
  'petrified',
  'poisoned',
  'prone',
  'restrained',
  'stunned',
  'unconscious',
] as const;
export type ConditionKey = (typeof CONDITIONS)[number];

/** The longest text about a state that the game master invented. */
export const MAX_EFFECT = 500;

/** What the invented states of a campaign change, by name. */
export type StateTexts = Readonly<Record<string, string>>;

/** The states that leave no movement. */
const HOLDING: readonly ConditionKey[] = [
  'grappled',
  'paralyzed',
  'petrified',
  'restrained',
  'unconscious',
];

/** The states in which nobody can keep a spell going. */
const BREAKING: readonly ConditionKey[] = [
  'incapacitated',
  'paralyzed',
  'petrified',
  'stunned',
  'unconscious',
];

/** The words that name each state, in both languages: a campaign may have been written in the other one. */
const WORDS: Record<ConditionKey, readonly string[]> = {
  blinded: ['blinded', 'blind', 'aveuglé'],
  charmed: ['charmed', 'charmé'],
  deafened: ['deafened', 'deaf', 'assourdi'],
  exhausted: ['exhaustion', 'exhausted', 'épuisement', 'épuisé'],
  frightened: ['frightened', 'effrayé', 'terrorisé'],
  grappled: ['grappled', 'agrippé', 'empoigné'],
  incapacitated: ['incapacitated', 'neutralisé'],
  invisible: ['invisible'],
  paralyzed: ['paralyzed', 'paralysed', 'paralysé'],
  petrified: ['petrified', 'pétrifié'],
  poisoned: ['poisoned', 'empoisonné'],
  prone: ['prone', 'à terre', 'au sol'],
  restrained: ['restrained', 'entravé'],
  stunned: ['stunned', 'étourdi'],
  unconscious: ['unconscious', 'inconscient'],
};

/** Reduces a word to what never changes: no capitals, no accents, no feminine or plural, no level. */
export function plainState(name: string): string {
  return name
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[\s\d]+$/u, '')
    .replace(/s$/u, '')
    .replace(/e+$/u, '')
    .replace(/\s+/gu, ' ')
    .trim();
}

const KEYS = new Map(
  CONDITIONS.flatMap((key) => WORDS[key].map((word) => [plainState(word), key] as const)),
);

/** Finds which state of the rules a name means; nothing when the game master invented it. */
export function conditionOf(name: string): ConditionKey | null {
  return KEYS.get(plainState(name)) ?? null;
}

/** Tells whether one of the states of a pawn is among these. */
function hasOne({ states }: Pick<Pawn, 'states'>, keys: readonly ConditionKey[]): boolean {
  return states.some(({ name }) => {
    const key = conditionOf(name);
    return key !== null && keys.includes(key);
  });
}

/** Tells whether a pawn cannot move because of its states. */
export function isHeld(pawn: Pick<Pawn, 'states'>): boolean {
  return hasOne(pawn, HOLDING);
}

/** Tells whether the states of a pawn stop it from keeping a spell going. */
export function losesSpell(pawn: Pick<Pawn, 'states'>): boolean {
  return hasOne(pawn, BREAKING);
}

/** Works out what a roll must reach to keep a spell going after a blow. */
export function spellRoll(damage: number): number {
  return Math.min(30, Math.max(10, Math.floor(damage / 2)));
}

/** Finds what a creature adds to that roll; null when its sheet does not say. */
export function spellBonus(sheet: Sheet): number | null {
  return valueOf(sheet, 'save.con');
}
