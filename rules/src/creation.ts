import {
  CHOICE_KINDS,
  type Choice,
  type ChoiceKind,
  type ChoicePart,
  type Chosen,
  SUBCLASS_LEVEL,
  belongsTo,
  chosenOn,
  givesSkills,
  isFilledIn,
  magicAt,
  offered,
  pointsToPlace,
} from './choices.ts';
import { languagesLeft } from './languages.ts';
import type { Sheet, Skill } from './sheet.ts';

/** The steps of a new character, in this order. Going up a level is not one of them. */
export type CreationStep = Exclude<ChoicePart, 'level'>;
const STEPS: readonly CreationStep[] = [...CHOICE_KINDS, 'languages', 'spells'];

/** What a step still waits for: the choice itself, or some of what it leaves to choose. */
export interface Wait {
  readonly kind: 'choice' | 'points' | 'skills' | 'languages' | 'spells';
  readonly count: number;
}
export type Waits = Readonly<Partial<Record<CreationStep, Wait>>>;

/** Shares the skills of a sheet among the choices that offer some, and lists those that miss a few. */
export function skillsLeft(sheet: Sheet, chosen: Chosen): Partial<Record<ChoiceKind, number>> {
  const has = (skill: Skill) => !!sheet.skills[skill];
  const places = CHOICE_KINDS.flatMap((kind) => {
    const choice = chosen[kind];
    if (!choice?.skills.length) return [];
    // What is given is never to choose: it only takes its own place, first, when it is on the sheet.
    const isGiven = givesSkills(choice);
    const count = isGiven ? choice.skills.filter(has).length : choice.skillCount;
    return Array.from({ length: count }, () => ({ kind, isGiven, skills: choice.skills }));
  }).sort((a, b) => Number(b.isGiven) - Number(a.isGiven));
  const holders = new Map<Skill, number>();
  /** Finds a skill for a place, moving those already placed when that makes room. */
  const seat = (at: number, seen: Set<Skill>): boolean =>
    places[at]!.skills.some((skill) => {
      if (!has(skill) || seen.has(skill)) return false;
      seen.add(skill);
      const other = holders.get(skill);
      if (other !== undefined && !seat(other, seen)) return false;
      holders.set(skill, at);
      return true;
    });
  const empty = places.filter((_, at) => !seat(at, new Set()));
  // A skill from anywhere else counts too: the game master may have allowed another one.
  const missing = places.length - Object.values(sheet.skills).filter(Boolean).length;
  const left: Partial<Record<ChoiceKind, number>> = {};
  for (const { kind } of empty.slice(0, Math.max(0, missing))) left[kind] = (left[kind] ?? 0) + 1;
  return left;
}

/** Counts the spells that the class of a character still leaves to choose at its level. */
export function spellsLeft(sheet: Sheet, { role }: Chosen): number {
  const magic = magicAt(role?.casting ?? null, sheet.level ?? 1);
  if (!magic) return 0;
  const cantrips = sheet.spells.filter(({ level }) => !level).length;
  return (
    Math.max(0, magic.cantrips - cantrips) +
    Math.max(0, magic.prepared - (sheet.spells.length - cantrips))
  );
}

/** Tells whether a choice is still to be made: a name written by hand is one, and an empty list asks for nothing. */
function isToChoose(
  sheet: Sheet,
  { role }: Chosen,
  kind: ChoiceKind,
  choices: readonly Choice[],
): boolean {
  if (sheet[kind].trim()) return false;
  if (kind !== 'subclass') return choices.length > 0;
  return (
    (sheet.level ?? 1) >= SUBCLASS_LEVEL &&
    choices.some((subclass) => belongsTo(subclass, role, sheet.role))
  );
}

/** Tells what each step of a new character still waits for. A list the campaign hides waits for nothing. */
export function waitsOf(
  sheet: Sheet,
  choices: readonly Choice[],
  hidden: readonly string[],
): Waits {
  const chosen = chosenOn(sheet, choices);
  const skills = skillsLeft(sheet, chosen);
  const points = pointsToPlace(sheet, chosen);
  const waits: Partial<Record<CreationStep, Wait>> = {};
  for (const kind of CHOICE_KINDS) {
    if (isToChoose(sheet, chosen, kind, offered(choices, kind, hidden)))
      waits[kind] = { kind: 'choice', count: 1 };
    else if (kind === 'background' && points) waits[kind] = { kind: 'points', count: points };
    else if (skills[kind]) waits[kind] = { kind: 'skills', count: skills[kind] };
  }
  for (const [kind, count] of [
    ['languages', languagesLeft(sheet, chosen)],
    ['spells', spellsLeft(sheet, chosen)],
  ] as const) {
    if (count && !hidden.includes(kind)) waits[kind] = { kind, count };
  }
  return waits;
}

/** Finds the step to go to after another one: the next that waits, else one left behind; null once all is done. */
export function stepAfter(waits: Waits, step: CreationStep): CreationStep | null {
  const at = STEPS.indexOf(step) + 1;
  return [...STEPS.slice(at), ...STEPS.slice(0, at)].find((one) => waits[one]) ?? null;
}

/**
 * Finds where a character left on the way must go on: only when the lists already filled in a part of it, since a sheet
 * copied from paper asks for nothing.
 */
export function stepToResume(
  sheet: Sheet,
  choices: readonly Choice[],
  waits: Waits,
): CreationStep | null {
  const step = (['species', 'role', 'background'] as const).find(
    (kind) => waits[kind]?.kind === 'choice',
  );
  const isBegun = Object.values(chosenOn(sheet, choices)).some(
    (choice: Choice | undefined) => choice && isFilledIn(sheet, choice),
  );
  return (isBegun && step) || null;
}
