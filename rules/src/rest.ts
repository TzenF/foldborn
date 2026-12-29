import { type Choice, chosenOn } from './choices.ts';
import { type Sheet, valueOf } from './sheet.ts';

/** An hour to catch one's breath, or a whole night. */
export const RESTS = ['short', 'long'] as const;
export type Rest = (typeof RESTS)[number];

/** What a rest changes on a sheet. */
export const RESTED = [
  'hp',
  'tempHp',
  'deathSuccesses',
  'deathFailures',
  'hitDiceLeft',
  'slots',
] as const satisfies readonly (keyof Sheet)[];
export type Rested = Pick<Sheet, (typeof RESTED)[number]>;

/** The dice a player rolled during a short rest, and what they show together. */
export interface Rolled {
  readonly dice: number;
  readonly total: number;
}

export const NO_DICE: Rolled = { dice: 0, total: 0 };

/** Reads the hit points of a character; one who was never hurt has them all. */
export function hpOf({ hp, maxHp }: Pick<Sheet, 'hp' | 'maxHp'>): number | null {
  return hp ?? maxHp;
}

/** Tells whether a character can rest: at 0 hit points, nobody can start. */
export function canRest(sheet: Sheet): boolean {
  return hpOf(sheet) !== 0;
}

/** Counts the dice a character can still roll; null when the sheet does not say. */
export function diceLeft({ hitDiceLeft, level }: Sheet): number | null {
  return hitDiceLeft ?? level;
}

/** Tells what the constitution adds to the dice rolled. */
export function restBonus(sheet: Sheet, dice: number): number {
  return (valueOf(sheet, 'mod.con') ?? 0) * dice;
}

/** Works out what a rest changes for a character. Nothing is written yet. */
export function restOf(
  sheet: Sheet,
  rest: Rest,
  choices: readonly Choice[],
  { dice, total }: Rolled = NO_DICE,
): Rested {
  const { maxHp, slots, level } = sheet;
  const hp = hpOf(sheet);
  const left = diceLeft(sheet);
  if (rest === 'long') {
    return {
      hp: maxHp ?? hp,
      tempHp: null,
      deathSuccesses: 0,
      deathFailures: 0,
      hitDiceLeft: sheet.hitDiceLeft === null ? null : Math.max(sheet.hitDiceLeft, level ?? 0),
      slots: slots.map(({ max }) => ({ max, used: 0 })),
    };
  }
  // Each die gives back at least one point, even with a poor constitution.
  const healed = dice ? Math.max(dice, total + restBonus(sheet, dice)) : 0;
  const isPact = chosenOn(sheet, choices).role?.casting === 'warlock';
  return {
    hp: hp === null || !healed ? sheet.hp : Math.max(hp, Math.min(hp + healed, maxHp ?? Infinity)),
    tempHp: sheet.tempHp,
    deathSuccesses: sheet.deathSuccesses,
    deathFailures: sheet.deathFailures,
    hitDiceLeft: dice && left !== null ? Math.max(0, left - dice) : sheet.hitDiceLeft,
    slots: isPact ? slots.map(({ max }) => ({ max, used: 0 })) : slots,
  };
}

/** Keeps, of a sheet, what a rest would change: enough to undo it. */
export function beforeRest(sheet: Sheet): Rested {
  return Object.fromEntries(RESTED.map((part) => [part, sheet[part]])) as unknown as Rested;
}

/** Counts the slots still there and all of them; null for who casts nothing. */
export function slotsLeft({ slots }: Pick<Sheet, 'slots'>): {
  readonly left: number;
  readonly max: number;
} | null {
  const max = slots.reduce((sum, level) => sum + level.max, 0);
  return max ? { left: slots.reduce((sum, level) => sum + level.max - level.used, 0), max } : null;
}

/** Any rest: “par repos”, “after a short rest”; never “the rest of your movement”. */
const ANY_REST = /\brepos\b|(?<!\bthe )\brests?\b(?! of\b)/iu;
/** A rest that may be short: “un repos court”, “any rest”, but not “un repos long”. */
const SHORT_REST =
  /\brepos\b(?!\s+longs?\b)|(?<!\bthe )(?<!\blong )(?<!\blong-)\brests?\b(?! of\b)/iu;
/** How long an elf sleeps gives nothing back. */
const ONLY_SLEEP = /\b4\s(?:heures|hours)\b/iu;
/** The longest name of a feature worth showing. */
const MAX_FEATURE = 60;

/** Lists the features to read again after a rest: the app does not count their uses, their text does. */
export function toReread({ features, feats }: Pick<Sheet, 'features' | 'feats'>, rest: Rest) {
  const mentions = rest === 'long' ? ANY_REST : SHORT_REST;
  const names = `${features}\n${feats}`.split('\n').flatMap((line) => {
    if (!mentions.test(line) || ONLY_SLEEP.test(line)) return [];
    const name = line.trim().split(/\s*[.:]\s|\s*[.:]$|\s*\(|\s[-–—]\s/u)[0]!;
    return [name.length > MAX_FEATURE ? `${name.slice(0, MAX_FEATURE - 1).trimEnd()}…` : name];
  });
  return [...new Set(names)];
}
