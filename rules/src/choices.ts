import { MAX_TEXT } from './limits.ts';
import type { MagicContent } from './magic.ts';
import {
  ABILITIES,
  type Ability,
  type Attack,
  BACKGROUND_POINTS,
  type Item,
  MAX_LEVEL,
  type Sheet,
  type Skill,
  type Slots,
  type Spell,
  SPELL_LEVELS,
  addLine,
  changeMaxHp,
  signed,
  valueOf,
} from './sheet.ts';

/** What can be chosen from a list instead of being written by hand. */
export const CHOICE_KINDS = ['species', 'role', 'subclass', 'background'] as const;
export type ChoiceKind = (typeof CHOICE_KINDS)[number];
/** The tabs of the page where a character is made, in order. */
export const CHOICE_PARTS = [...CHOICE_KINDS, 'languages', 'spells', 'level'] as const;
export type ChoicePart = (typeof CHOICE_PARTS)[number];

/** The classes of the free rules that cast spells, each with its own list. */
export const CASTERS = [
  'bard',
  'cleric',
  'druid',
  'paladin',
  'ranger',
  'sorcerer',
  'warlock',
  'wizard',
] as const;
export type Caster = (typeof CASTERS)[number];

/** Something a character receives when reaching a level. */
export interface Gain {
  readonly level: number;
  readonly name: string;
  readonly text: string;
}

/** A weapon of the starting equipment, before the abilities of a character are known. */
export interface Weapon {
  readonly name: string;
  readonly dice: string;
  /** The type of its damage, in the words of the sheet. */
  readonly type: string;
  readonly range: string;
  readonly note: string;
  /** `best` is the higher of strength and dexterity. */
  readonly ability: 'str' | 'dex' | 'best';
}

/** What the starting armor gives: a base, some dexterity, and sometimes another ability. */
export interface Armor {
  readonly base: number;
  readonly dex: number;
  readonly plus: Ability | null;
}

/** A species, a class, a subclass or a background. What does not concern it stays empty. */
export interface ChoiceContent {
  readonly name: string;
  readonly about: string;
  /** The class a subclass belongs to, by name. */
  readonly role: string;
  readonly size: string;
  readonly speed: string;
  readonly hitDie: number | null;
  /** Hit points added at each level, such as those of a dwarf. */
  readonly toughness: number;
  readonly saves: readonly Ability[];
  readonly skillCount: number;
  readonly skills: readonly Skill[];
  /** Weapons, armor, tools: one line each. */
  readonly training: string;
  /** Six scores in the order of a sheet, or none. */
  readonly scores: readonly number[];
  /** Casts spells like this class. */
  readonly casting: Caster | null;
  /** The abilities a background can raise. */
  readonly abilities: readonly Ability[];
  readonly feat: string;
  readonly armor: Armor | null;
  readonly items: readonly Pick<Item, 'name' | 'quantity'>[];
  readonly weapons: readonly Weapon[];
  readonly gold: number;
  readonly gains: readonly Gain[];
}

export const EMPTY_CHOICE: ChoiceContent = {
  name: '',
  about: '',
  role: '',
  size: '',
  speed: '',
  hitDie: null,
  toughness: 0,
  saves: [],
  skillCount: 0,
  skills: [],
  training: '',
  scores: [],
  casting: null,
  abilities: [],
  feat: '',
  armor: null,
  items: [],
  weapons: [],
  gold: 0,
  gains: [],
};

/** A spell to choose from. */
export interface SpellContent extends Omit<Spell, 'secret'> {
  /** The classes that can take it: those of the free rules, or the names of the reader's own. */
  readonly roles: readonly string[];
}

export const EMPTY_SPELL: SpellContent = {
  name: '',
  level: 0,
  effect: '',
  range: '',
  duration: '',
  description: '',
  roles: [],
};

interface Kept {
  readonly id: string;
}

/** What the reader invented. It serves in every campaign. */
export type OwnChoice =
  | (Kept & { readonly kind: ChoiceKind; readonly content: ChoiceContent })
  | (Kept & { readonly kind: 'spell'; readonly content: SpellContent })
  | (Kept & { readonly kind: 'item'; readonly content: MagicContent });
export type NewChoice =
  | { readonly kind: ChoiceKind; readonly content: ChoiceContent }
  | { readonly kind: 'spell'; readonly content: SpellContent }
  | { readonly kind: 'item'; readonly content: MagicContent };

/** What a campaign can stop offering at once: everything the reader made, or a part of the free rules. */
export const HIDEABLE = [
  'own',
  'species',
  'roles',
  'backgrounds',
  'languages',
  'spells',
  'items',
] as const;
export type Hideable = (typeof HIDEABLE)[number];

export const MAX_GAINS = 60;
export const MAX_KIT = 40;
/** The longest text of one feature. */
export const MAX_GAIN = 2_000;
export const HIT_DICE = [4, 6, 8, 10, 12, 20] as const;

/** One of the lineages of a species of the free rules: the wood elves, the red dragons. */
export interface Lineage {
  readonly key: string;
  /** What its button says. */
  readonly short: string;
  readonly about: string;
  /** What the sheet says: the species, told more closely. */
  readonly name: string;
  readonly names: readonly string[];
  /** Empty when it is the one of the species. */
  readonly speed: string;
  /** The damage it resists. */
  readonly resistance: string;
  readonly gains: readonly Gain[];
}

/** What a species asks when it is chosen. */
export interface Lineages {
  readonly question: string;
  /** The names of the features that only ask the question. */
  readonly asks: readonly string[];
  /** What the species gives while no lineage is chosen. */
  readonly gains: readonly Gain[];
  /** What the sheet says once the ability of its spells is chosen; nothing for a lineage without spells. */
  readonly castWith: Readonly<Partial<Record<Ability, string>>>;
  /** The lineages are put together by what is said about them. */
  readonly grouped: boolean;
  readonly options: readonly Lineage[];
}

/** A choice as the lists show it. */
export interface Choice extends ChoiceContent {
  readonly id: string;
  readonly kind: ChoiceKind;
  /** Made by the reader. */
  readonly own: boolean;
  /** Its names in every language, to recognise it on a sheet. */
  readonly names: readonly string[];
  readonly lineages?: Lineages;
  /** The lineage already chosen, whose gains are then among the others. */
  readonly lineage?: Lineage;
}

/** A spell as the lists show it. */
export interface SpellChoice extends SpellContent {
  readonly id: string;
  readonly own: boolean;
  /** Its names in every language, to recognise it on a sheet. */
  readonly names: readonly string[];
  /** What the free rules say about it, piece by piece; `description` holds it all. */
  readonly facts?: {
    readonly school: string;
    readonly time: string;
    readonly parts: string;
    readonly text: string;
    /** What a higher slot, or a higher level, changes. */
    readonly more: string;
    /** The whole official text, in English, when `text` is a short translation of it. */
    readonly full: string;
  };
}

/** Writes a name without capitals, accents or spaces around, to compare it. */
export function plain(name: string): string {
  return name.normalize('NFD').replace(/\p{M}/gu, '').replace(/’/gu, "'").trim().toLowerCase();
}

/** Puts the reader's own choices before the ready ones, in alphabetical order. */
export function allChoices(ready: readonly Choice[], own: readonly OwnChoice[]): Choice[] {
  const mine = own.flatMap((choice) =>
    choice.kind === 'spell' || choice.kind === 'item'
      ? []
      : [
          {
            ...choice.content,
            id: choice.id,
            kind: choice.kind,
            own: true,
            names: [choice.content.name],
          },
        ],
  );
  return [...mine, ...ready].sort(
    (a, b) => Number(b.own) - Number(a.own) || a.name.localeCompare(b.name),
  );
}

/** Puts the reader's own spells with the ready ones, by level then in alphabetical order. */
export function allSpells(ready: readonly SpellChoice[], own: readonly OwnChoice[]): SpellChoice[] {
  const mine = own.flatMap((choice) =>
    choice.kind === 'spell'
      ? [{ ...choice.content, id: choice.id, own: true, names: [choice.content.name] }]
      : [],
  );
  return [...mine, ...ready].sort((a, b) => a.level - b.level || a.name.localeCompare(b.name));
}

/** Tells whether a campaign still offers something. */
export function isOffered(
  { id, own, kind }: Pick<Choice, 'id' | 'own'> & { readonly kind?: ChoiceKind },
  hidden: readonly string[],
): boolean {
  if (own) return !hidden.includes('own') && !hidden.includes(id);
  const group: Hideable =
    kind === undefined
      ? 'spells'
      : kind === 'species'
        ? 'species'
        : kind === 'background'
          ? 'backgrounds'
          : 'roles';
  return !hidden.includes(group);
}

/** Keeps what this campaign offers of one kind. */
export function offered(
  choices: readonly Choice[],
  kind: ChoiceKind,
  hidden: readonly string[],
): Choice[] {
  return choices.filter((choice) => choice.kind === kind && isOffered(choice, hidden));
}

/** Finds what is written on a sheet among the choices, whatever the language and the capitals. */
export function named(
  choices: readonly Choice[],
  kind: ChoiceKind,
  name: string,
): Choice | undefined {
  const wanted = plain(name);
  if (!wanted) return undefined;
  return choices.find(
    (choice) => choice.kind === kind && choice.names.some((known) => plain(known) === wanted),
  );
}

/** Makes a species more precise: what the lineage gives takes the place of the question. */
export function withLineage(
  choice: Choice,
  lineage: Lineage,
  ability: Ability | null = null,
): Choice {
  const words = (ability && choice.lineages?.castWith[ability]) ?? '';
  const first = lineage.gains.findIndex(({ level }) => level === 1);
  const gains = lineage.gains.map((gain, at) =>
    words && at === first ? { ...gain, text: `${gain.text} ${words}` } : gain,
  );
  const replaced = [...(choice.lineages?.asks ?? []), ...gains.map(({ name }) => name)];
  const others = (choice.lineages?.gains ?? []).filter(({ name }) => !replaced.includes(name));
  return {
    ...choice,
    name: lineage.name,
    speed: lineage.speed || choice.speed,
    gains: [...gains, ...others].sort((a, b) => a.level - b.level),
    lineage,
  };
}

/** Finds the lineage a name tells: “Drow”, “Elfe des bois”, “Drakéide rouge”. */
function lineageNamed(choices: readonly Choice[], name: string): Choice | undefined {
  const wanted = plain(name);
  if (!wanted) return undefined;
  for (const choice of choices) {
    const lineage = choice.lineages?.options.find(({ names }) =>
      names.some((known) => plain(known) === wanted),
    );
    if (lineage) return withLineage(choice, lineage);
  }
  return undefined;
}

/** Finds which ability a sheet gives to the spells of its lineage. */
export function lineageAbility(sheet: Sheet, { lineages }: Choice): Ability | null {
  const words = Object.entries(lineages?.castWith ?? {}) as [Ability, string][];
  return words.find(([, said]) => sheet.features.includes(said))?.[0] ?? null;
}

/**
 * Finds what a sheet says it is. A species is often told more closely: “Elfe des bois” is an elf with its lineage, and
 * “Elfe de la lune” is still an elf.
 */
export function recognised(
  choices: readonly Choice[],
  kind: ChoiceKind,
  name: string,
): Choice | undefined {
  const exact =
    named(choices, kind, name) ?? (kind === 'species' ? lineageNamed(choices, name) : undefined);
  if (exact || kind !== 'species') return exact;
  const wanted = plain(name);
  return choices.find(
    (choice) =>
      choice.kind === kind && choice.names.some((known) => wanted.startsWith(`${plain(known)} `)),
  );
}

/** What a character already chose, as far as the lists know it. */
export interface Chosen {
  readonly species: Choice | undefined;
  readonly role: Choice | undefined;
  readonly subclass: Choice | undefined;
  readonly background: Choice | undefined;
}

/** Recognises everything a sheet names. */
export function chosenOn(sheet: Sheet, choices: readonly Choice[]): Chosen {
  return {
    species: recognised(choices, 'species', sheet.species),
    role: recognised(choices, 'role', sheet.role),
    subclass: recognised(choices, 'subclass', sheet.subclass),
    background: recognised(choices, 'background', sheet.background),
  };
}

/** Tells whether a subclass belongs to the class of a sheet. */
export function belongsTo(subclass: Choice, role: Choice | undefined, written: string): boolean {
  if (!subclass.role) return true;
  const names = role ? role.names : [written];
  return names.some((name) => plain(name) === plain(subclass.role));
}

/** The slots of a full caster, one row per level. */
const FULL_SLOTS =
  `2 3 42 43 432 433 4331 4332 43331 43332 433321 433321 4333211 4333211 43332111 43332111
  433321111 433331111 433332111 433332211`.split(/\s+/u);
/** How many spells a caster prepares, from the level 1 to 20. */
const PREPARED = {
  full: [4, 5, 6, 7, 9, 10, 11, 12, 14, 15, 16, 16, 17, 17, 18, 18, 19, 20, 21, 22],
  sorcerer: [2, 4, 6, 7, 9, 10, 11, 12, 14, 15, 16, 16, 17, 17, 18, 18, 19, 20, 21, 22],
  wizard: [4, 5, 6, 7, 9, 10, 11, 12, 14, 15, 16, 16, 17, 18, 19, 21, 22, 23, 24, 25],
  half: [2, 3, 4, 5, 6, 6, 7, 7, 9, 9, 10, 10, 11, 11, 12, 12, 14, 14, 15, 15],
  warlock: [2, 3, 4, 5, 6, 7, 8, 9, 10, 10, 11, 11, 12, 12, 13, 13, 14, 14, 15, 15],
} as const;
interface Casting {
  readonly ability: Ability;
  readonly pace: 'full' | 'half' | 'pact';
  readonly prepared: readonly number[];
  /** The spells without limit known at the levels 1, 4 and 10. */
  readonly cantrips: readonly [number, number, number];
}
const CASTING: Readonly<Record<Caster, Casting>> = {
  bard: { ability: 'cha', pace: 'full', prepared: PREPARED.full, cantrips: [2, 3, 4] },
  cleric: { ability: 'wis', pace: 'full', prepared: PREPARED.full, cantrips: [3, 4, 5] },
  druid: { ability: 'wis', pace: 'full', prepared: PREPARED.full, cantrips: [2, 3, 4] },
  paladin: { ability: 'cha', pace: 'half', prepared: PREPARED.half, cantrips: [0, 0, 0] },
  ranger: { ability: 'wis', pace: 'half', prepared: PREPARED.half, cantrips: [0, 0, 0] },
  sorcerer: { ability: 'cha', pace: 'full', prepared: PREPARED.sorcerer, cantrips: [4, 5, 6] },
  warlock: { ability: 'cha', pace: 'pact', prepared: PREPARED.warlock, cantrips: [2, 3, 4] },
  wizard: { ability: 'int', pace: 'full', prepared: PREPARED.wizard, cantrips: [3, 4, 5] },
};

/** What a caster has at a level. */
export interface Magic {
  readonly ability: Ability;
  readonly cantrips: number;
  readonly prepared: number;
  /** How many slots of each level, from 1 to 9. */
  readonly slots: readonly number[];
  /** The highest level of spell that can be learnt. */
  readonly highest: number;
}

/** Keeps a level between the first and the last. */
function clamp(level: number): number {
  return Math.min(Math.max(level, 1), MAX_LEVEL);
}

/** Works out the slots of a caster at a level. */
function slotsAt(pace: Casting['pace'], level: number): number[] {
  const slots = Array.from({ length: SPELL_LEVELS }, () => 0);
  if (pace === 'pact') {
    slots[Math.min(Math.ceil(level / 2), 5) - 1] =
      level >= 17 ? 4 : level >= 11 ? 3 : level >= 2 ? 2 : 1;
    return slots;
  }
  const row = FULL_SLOTS[(pace === 'half' ? Math.ceil(level / 2) : level) - 1]!;
  return slots.map((_, at) => Number(row[at] ?? 0));
}

/** Tells what a caster has at a level; nothing for who does not cast. */
export function magicAt(casting: Caster | null, level: number): Magic | null {
  if (!casting) return null;
  const at = clamp(level);
  const { ability, pace, prepared, cantrips } = CASTING[casting];
  const slots = slotsAt(pace, at);
  // A warlock learns one spell of each higher level without having a slot for it.
  const arcanum = pace === 'pact' && at >= 11 ? Math.min(Math.ceil(at / 2), SPELL_LEVELS) : 0;
  return {
    ability,
    cantrips: cantrips[at >= 10 ? 2 : at >= 4 ? 1 : 0],
    prepared: prepared[at - 1]!,
    slots,
    highest: Math.max(
      arcanum,
      slots.reduce((last, count, i) => (count ? i + 1 : last), 0),
    ),
  };
}

/** The hit points of a character whose level, class and constitution are known, with the average of each die. */
export function averageHp(sheet: Sheet, { species, role, subclass }: Chosen): number | null {
  const constitution = valueOf(sheet, 'mod.con');
  if (!role?.hitDie || sheet.level === null || constitution === null) return null;
  const tough =
    role.toughness +
    (species?.toughness ?? 0) +
    (subclass && sheet.level >= SUBCLASS_LEVEL ? subclass.toughness : 0);
  const later = (sheet.level - 1) * Math.max(1, role.hitDie / 2 + 1 + constitution);
  return Math.max(1, role.hitDie + constitution) + later + tough * sheet.level;
}

/** The level at which a class is made more precise. */
export const SUBCLASS_LEVEL = 3;

/** Works out the armor class given by what a class wears at the start. */
function armorOf(sheet: Sheet, role: Choice | undefined): number | null {
  if (!role?.armor) return null;
  const { base, dex, plus } = role.armor;
  const agility = dex ? valueOf(sheet, 'mod.dex') : 0;
  const more = plus ? valueOf(sheet, `mod.${plus}`) : 0;
  return agility === null || more === null ? null : base + Math.min(agility, dex) + more;
}

/** Writes a weapon as a line of the sheet, with the bonuses of the character once they are known. */
function attackWith(sheet: Sheet, { name, dice, type, range, note, ability }: Weapon): Attack {
  const [strength, dexterity] = [valueOf(sheet, 'mod.str'), valueOf(sheet, 'mod.dex')];
  const best = strength === null || dexterity === null ? null : Math.max(strength, dexterity);
  const modifier = ability === 'str' ? strength : ability === 'dex' ? dexterity : best;
  const proficiency = valueOf(sheet, 'proficiency');
  const known = modifier !== null && proficiency !== null;
  const more = modifier ? ` ${modifier < 0 ? '−' : '+'} ${Math.abs(modifier)}` : '';
  return {
    name,
    bonus: known ? signed(modifier + proficiency) : '',
    damage: `${dice}${more} ${type}`.trim(),
    range,
    note,
    secret: false,
  };
}

/** The dice a character rolls to recover during a short rest. */
function hitDiceOf(sheet: Sheet, role: Choice | undefined): string {
  return role?.hitDie && sheet.level ? `${sheet.level}d${role.hitDie}` : '';
}

/** What the rules work out from the rest of a sheet. */
type WorkedOut = Pick<Sheet, 'maxHp' | 'armor' | 'hitDice' | 'hitDiceLeft'> & {
  readonly slots: readonly number[] | null;
  readonly attacks: readonly Attack[];
};

/** Works out everything that depends on the level and the abilities. */
function workOut(sheet: Sheet, choices: readonly Choice[]): WorkedOut {
  const chosen = chosenOn(sheet, choices);
  const { role } = chosen;
  return {
    maxHp: averageHp(sheet, chosen),
    armor: armorOf(sheet, role),
    hitDice: hitDiceOf(sheet, role),
    hitDiceLeft: role?.hitDie ? sheet.level : null,
    slots: magicAt(role?.casting ?? null, sheet.level ?? 1)?.slots ?? null,
    attacks: (role?.weapons ?? []).map((weapon) => attackWith(sheet, weapon)),
  };
}

/** Tells whether two lines say the same thing. */
function sameAttack(one: Attack, other: Attack): boolean {
  return one.name === other.name && one.bonus === other.bonus && one.damage === other.damage;
}

/**
 * Changes a sheet, then brings up to date the numbers the rules had worked out from what changed. A number written
 * by hand is never touched.
 */
export function follow(before: Sheet, after: Sheet, choices: readonly Choice[]): Sheet {
  const [old, now] = [workOut(before, choices), workOut(after, choices)];
  let sheet = after;
  if (old.maxHp !== null && now.maxHp !== null && before.maxHp === old.maxHp) {
    sheet = changeMaxHp(sheet, now.maxHp);
  }
  if (old.armor !== null && now.armor !== null && before.armor === old.armor) {
    sheet = { ...sheet, armor: now.armor };
  }
  if (old.hitDice && before.hitDice === old.hitDice) sheet = { ...sheet, hitDice: now.hitDice };
  if (old.hitDiceLeft !== null && now.hitDiceLeft !== null && before.hitDiceLeft !== null) {
    const left = before.hitDiceLeft + now.hitDiceLeft - old.hitDiceLeft;
    sheet = { ...sheet, hitDiceLeft: Math.max(0, left) };
  }
  if (old.slots && now.slots && old.slots.every((max, at) => before.slots[at]!.max === max)) {
    sheet = { ...sheet, slots: withSlots(sheet, now.slots) };
  }
  const attacks = sheet.attacks.map((attack) => {
    const at = old.attacks.findIndex((worked) => sameAttack(worked, attack));
    const fresh = now.attacks[at];
    return fresh ? { ...attack, bonus: fresh.bonus, damage: fresh.damage } : attack;
  });
  return { ...sheet, attacks };
}

/** Gives each level its number of slots; those already spent stay so. */
function withSlots(sheet: Sheet, slots: readonly number[]): Slots[] {
  return sheet.slots.map(({ used }, at) => ({
    max: slots[at] ?? 0,
    used: Math.min(used, slots[at] ?? 0),
  }));
}

/** Writes a line the way the texts of a sheet hold it. */
function lineOf({ name, text }: Pick<Gain, 'name' | 'text'>): string {
  if (!name) return text;
  return text ? `${name}. ${text}` : name;
}

/** Adds to a text the lines it does not have yet; a line is known by its first words. */
function withLines(text: string, lines: readonly string[]): string {
  const written = text.split('\n').map(plain);
  const missing = lines.filter((line) => {
    const start = plain(line.split('. ')[0]!);
    // “Persistent Rage” is not “Rage”, and “Rage master” neither.
    return !written.some(
      (other) => other.startsWith(start) && !/^\s?\p{L}/u.test(other.slice(start.length)),
    );
  });
  const joined = [text.trimEnd(), ...new Set(missing)].filter(Boolean).join('\n');
  return joined.length > MAX_TEXT ? text : joined;
}

/** What a choice gives a character of this level. */
export function gainsAt(choice: ChoiceContent, level: number): Gain[] {
  return choice.gains.filter((gain) => gain.level <= level);
}

/** What the reader decided next to a choice. */
export interface Picks {
  /** The skills taken among those offered. */
  readonly skills: readonly Skill[];
  /** The scores for the abilities still empty, in the order of a sheet; none to leave them empty. */
  readonly scores: readonly (number | null)[];
  /** Writes the starting equipment too. */
  readonly kit: boolean;
  /** Where the points of a background go. */
  readonly points: Raise;
}

const NO_PICKS: Picks = { skills: [], scores: [], kit: false, points: {} };

/** Writes only the name of a choice on a sheet. Another background brings no point with its name alone. */
export function writeName(sheet: Sheet, { kind, name }: Pick<Choice, 'kind' | 'name'>): Sheet {
  const isOther = kind === 'background' && name !== sheet.background;
  return { ...sheet, [kind]: name, ...(isOther && { pointsLeft: 0 }) };
}

/** Takes away what the app wrote for the other lineages of a species, letter for letter: the rest is the reader's. */
function withoutOtherLineages(text: string, choice: Choice): string {
  const { lineages } = choice;
  if (!lineages) return text;
  const abilities = [null, ...(Object.keys(lineages.castWith) as Ability[])];
  const others = [
    ...lineages.gains,
    ...lineages.options.flatMap((option) =>
      abilities.flatMap((ability) => withLineage(choice, option, ability).gains),
    ),
  ];
  const kept = choice.gains.map(lineOf);
  const dropped = new Set(others.map(lineOf).filter((line) => !kept.includes(line)));
  return text
    .split('\n')
    .filter((line) => !dropped.has(line.trim()))
    .join('\n');
}

/** Writes what a lineage resists, in place of what the one before resisted. */
function withResistance(
  text: string,
  before: Lineage | undefined,
  now: Lineage | undefined,
): string {
  const words = text.split(/,\s*/u).filter((word) => word.trim());
  const kept = words.filter(
    (word) => !before?.resistance || plain(word) !== plain(before.resistance),
  );
  const isKnown = kept.some((word) => plain(word) === plain(now?.resistance ?? ''));
  if (kept.length === words.length && (isKnown || !now?.resistance)) return text;
  return [...kept, ...(now?.resistance && !isKnown ? [now.resistance] : [])].join(', ');
}

/**
 * Fills in what a choice gives, in the empty boxes only: what the reader wrote stays as it is. The long texts receive
 * the lines they miss.
 */
export function fill(
  before: Sheet,
  choice: Choice,
  choices: readonly Choice[],
  picks: Partial<Picks> = {},
): Sheet {
  const { skills, scores, kit, points } = { ...NO_PICKS, ...picks };
  const level = before.level ?? 1;
  const old = recognised(choices, choice.kind, before[choice.kind]);
  const isSame = old?.id === choice.id;
  const hadSpeed = isSame && !!choice.speed && before.speed === old.speed;
  const training = choice.training.split('\n').filter(Boolean);
  const gains = gainsAt(choice, level).map(lineOf);
  const renamed = { ...writeName(before, choice), level };
  const base: Sheet = {
    ...renamed,
    size: before.size || choice.size,
    speed: hadSpeed ? choice.speed : before.speed || choice.speed,
    resistances: withResistance(
      before.resistances,
      isSame ? old.lineage : undefined,
      choice.lineage,
    ),
    saves: before.saves.length || !choice.saves.length ? before.saves : choice.saves,
    skills: {
      ...Object.fromEntries(skills.map((skill) => [skill, 1])),
      ...before.skills,
    },
    abilities: Object.fromEntries(
      ABILITIES.map((ability, at) => [ability, before.abilities[ability] ?? scores[at] ?? null]),
    ) as Sheet['abilities'],
    proficiencies: withLines(before.proficiencies, training),
    feats: choice.feat ? withLines(before.feats, [choice.feat]) : before.feats,
    features: withLines(withoutOtherLineages(before.features, choice), gains),
  };
  // The points of a background come with it, once: filling in the same one again adds none.
  const isNewBackground = choice.kind === 'background' && !isSame && choice.abilities.length > 0;
  const raised = isNewBackground
    ? placed({ ...base, pointsLeft: BACKGROUND_POINTS }, points)
    : base;
  const sheet = kit ? withKit(raised, choice) : raised;
  // A new class or species changes numbers already worked out; the boxes still empty receive theirs.
  const followed = withNumbers(follow({ ...before, level }, sheet, choices), choices);
  // What the character wears is only known with the starting equipment.
  return kit && followed.armor === null
    ? { ...followed, armor: armorOf(followed, choice.armor ? choice : undefined) }
    : followed;
}

/** Adds the starting equipment to a character who has none. */
function withKit(sheet: Sheet, { items, weapons, gold }: ChoiceContent): Sheet {
  const missing = items.filter(
    ({ name }) => !sheet.items.some((item) => plain(item.name) === plain(name)),
  );
  const carried = missing.reduce((all, item) => addLine(all, 'items', item), sheet);
  const attacks = weapons
    .filter(({ name }) => !sheet.attacks.some((attack) => plain(attack.name) === plain(name)))
    .map((weapon) => attackWith(sheet, weapon));
  const coins =
    gold && missing.length ? { ...sheet.coins, gp: (sheet.coins.gp ?? 0) + gold } : sheet.coins;
  return { ...carried, attacks: [...sheet.attacks, ...attacks], coins };
}

/** Tells whether the lists filled in a choice: its texts are on the sheet, letter for letter, not only its name. */
export function isFilledIn({ features, feats }: Sheet, { gains, feat }: Choice): boolean {
  const lines = new Set(`${features}\n${feats}`.split('\n'));
  const told = [...gains.filter(({ text }) => text).map(lineOf), feat];
  return told.some((line) => line && lines.has(line));
}

/** Adds to a sheet the skills taken after the choice that offers them. */
export function addSkills(sheet: Sheet, skills: readonly Skill[]): Sheet {
  const added = Object.fromEntries(skills.map((skill) => [skill, 1]));
  return { ...sheet, skills: { ...added, ...sheet.skills } };
}

/** Writes the numbers a class gives into the boxes still empty. */
function withNumbers(sheet: Sheet, choices: readonly Choice[]): Sheet {
  const worked = workOut(sheet, choices);
  const { role } = chosenOn(sheet, choices);
  const casting = magicAt(role?.casting ?? null, sheet.level ?? 1);
  const noSlots = sheet.slots.every(({ max }) => !max);
  const healed =
    sheet.maxHp === null && worked.maxHp !== null ? changeMaxHp(sheet, worked.maxHp) : sheet;
  return {
    ...healed,
    hitDice: sheet.hitDice || worked.hitDice,
    hitDiceLeft: sheet.hitDiceLeft ?? worked.hitDiceLeft,
    spellAbility: sheet.spellAbility ?? casting?.ability ?? null,
    slots: noSlots && casting ? withSlots(sheet, casting.slots) : sheet.slots,
  };
}

/** How much some abilities grow. */
export type Raise = Readonly<Partial<Record<Ability, number>>>;

/** Raises some abilities, up to 20; one still empty stays so. */
function withAbilities(sheet: Sheet, by: Raise): Sheet {
  const abilities = Object.fromEntries(
    ABILITIES.map((ability) => {
      const score = sheet.abilities[ability];
      const more = by[ability] ?? 0;
      return [ability, score === null ? null : Math.max(score, Math.min(score + more, 20))];
    }),
  ) as Sheet['abilities'];
  return { ...sheet, abilities };
}

/** Raises some abilities, up to 20, and what depends on them. */
export function raise(sheet: Sheet, by: Raise, choices: readonly Choice[]): Sheet {
  return follow(sheet, withAbilities(sheet, by), choices);
}

/** Raises some abilities with the points of the background, and counts those that are left. */
function placed(sheet: Sheet, by: Raise): Sheet {
  const used = ABILITIES.reduce(
    (sum, ability) => sum + (sheet.abilities[ability] === null ? 0 : (by[ability] ?? 0)),
    0,
  );
  return { ...withAbilities(sheet, by), pointsLeft: Math.max(0, sheet.pointsLeft - used) };
}

/** Places some of the points the background still has to give, with what depends on the abilities. */
export function placePoints(sheet: Sheet, by: Raise, choices: readonly Choice[]): Sheet {
  return follow(sheet, placed(sheet, by), choices);
}

/** Tells how many points of the background still wait: none for a background the lists do not know. */
export function pointsToPlace(sheet: Sheet, { background }: Chosen): number {
  return background?.abilities.length ? sheet.pointsLeft : 0;
}

/** Tells whether a choice gives all its skills, with nothing to choose. */
export function givesSkills({ skills, skillCount }: ChoiceContent): boolean {
  return skills.length > 0 && skills.length <= skillCount;
}

/** Lists the skills a choice would give to a character who already has them; none once the choice is on the sheet. */
export function skillsTwice(sheet: Sheet, choice: Choice, choices: readonly Choice[]): Skill[] {
  const isThere = recognised(choices, choice.kind, sheet[choice.kind])?.id === choice.id;
  return isThere || !givesSkills(choice)
    ? []
    : choice.skills.filter((skill) => sheet.skills[skill]);
}

/** What reaching the next level brings. */
export interface Step {
  readonly level: number;
  readonly gains: readonly Gain[];
  /** The hit points gained with the average of the die, and what to add to the die when it is rolled. */
  readonly hp: { readonly die: number; readonly average: number; readonly more: number } | null;
  /** The slots that change, by spell level. */
  readonly slots: readonly { readonly level: number; readonly from: number; readonly to: number }[];
  readonly before: Magic | null;
  readonly after: Magic | null;
  /** A subclass is still to be chosen. */
  readonly subclass: boolean;
  /** Two points to share between the abilities. */
  readonly better: boolean;
}

/** Tells what the next level brings to a character; null at the last one. */
export function nextStep(sheet: Sheet, choices: readonly Choice[]): Step | null {
  const from = sheet.level ?? 1;
  if (from >= MAX_LEVEL) return null;
  const level = from + 1;
  const { species, role, subclass } = chosenOn(sheet, choices);
  const gains = [role, subclass, species].flatMap(
    (choice) => choice?.gains.filter((gain) => gain.level === level) ?? [],
  );
  const constitution = valueOf(sheet, 'mod.con') ?? 0;
  const tough =
    (role?.toughness ?? 0) + (species?.toughness ?? 0) + (subclass ? subclass.toughness : 0);
  const [before, after] = [from, level].map((at) => magicAt(role?.casting ?? null, at));
  return {
    level,
    gains,
    hp: role?.hitDie
      ? {
          die: role.hitDie,
          average: Math.max(1, role.hitDie / 2 + 1 + constitution) + tough,
          more: constitution + tough,
        }
      : null,
    slots: (after?.slots ?? []).flatMap((to, at) =>
      to === before!.slots[at] ? [] : [{ level: at + 1, from: before!.slots[at]!, to }],
    ),
    before: before ?? null,
    after: after ?? null,
    subclass: level >= SUBCLASS_LEVEL && !!role && !sheet.subclass.trim(),
    better: gains.some(({ name }) => BETTER_NAMES.includes(plain(name))),
  };
}

/** The feature that raises the abilities, in both languages. */
const BETTER_NAMES = ['ability score improvement', 'amelioration de caracteristiques'];

/** Moves a character to the next level with the hit points gained and the abilities raised. */
export function levelUp(
  sheet: Sheet,
  choices: readonly Choice[],
  hp: number,
  by: Raise = {},
): Sheet {
  const step = nextStep(sheet, choices);
  if (!step) return sheet;
  // The improvement itself is not a feature to remember: it is already in the abilities.
  const gains = step.gains.filter(({ name }) => !BETTER_NAMES.includes(plain(name))).map(lineOf);
  const features = withLines(sheet.features, gains);
  const grown = withAbilities({ ...sheet, level: step.level, features }, by);
  const followed = follow(sheet, grown, choices);
  if (sheet.maxHp === null) return { ...followed, maxHp: null, hp: sheet.hp };
  // A higher constitution also counts for the levels already reached.
  const constitution = (valueOf(grown, 'mod.con') ?? 0) - (valueOf(sheet, 'mod.con') ?? 0);
  const gained = hp + constitution * step.level;
  return {
    ...followed,
    maxHp: sheet.maxHp + gained,
    hp: sheet.hp === null ? null : sheet.hp + gained,
  };
}

/** What leaves the rules, for a word next to it: it never prevents anything. */
export type Hint =
  | { readonly kind: 'skills'; readonly taken: number; readonly allowed: number }
  | { readonly kind: 'subclassLevel' }
  | { readonly kind: 'otherClass' }
  | { readonly kind: 'spellClass' }
  | { readonly kind: 'spellLevel'; readonly highest: number }
  | { readonly kind: 'prepared' | 'cantrips'; readonly taken: number; readonly allowed: number };

/** Warns when more skills are taken than a choice offers. */
export function skillHint(choice: Choice, taken: number): Hint | null {
  return choice.skillCount && taken > choice.skillCount
    ? { kind: 'skills', taken, allowed: choice.skillCount }
    : null;
}

/** Warns about a subclass that comes too early, or belongs to another class. */
export function subclassHint(
  sheet: Sheet,
  subclass: Choice,
  choices: readonly Choice[],
): Hint | null {
  const { role } = chosenOn(sheet, choices);
  if (sheet.role.trim() && !belongsTo(subclass, role, sheet.role)) return { kind: 'otherClass' };
  return role && (sheet.level ?? 1) < SUBCLASS_LEVEL ? { kind: 'subclassLevel' } : null;
}

/** Tells whether a class can take a spell, by its list or by its own name. */
export function canCast(spell: SpellContent, role: Choice | undefined): boolean {
  if (!role) return false;
  return spell.roles.some(
    (name) => name === role.casting || role.names.some((known) => plain(known) === plain(name)),
  );
}

/** Warns about a spell the class of a character cannot take yet. */
export function spellHint(
  sheet: Sheet,
  spell: SpellContent,
  role: Choice | undefined,
): Hint | null {
  const magic = magicAt(role?.casting ?? null, sheet.level ?? 1);
  if (!magic) return null;
  if (spell.roles.length && !canCast(spell, role)) return { kind: 'spellClass' };
  return spell.level > magic.highest ? { kind: 'spellLevel', highest: magic.highest } : null;
}

/** Warns when a sheet holds more spells than its class prepares. */
export function spellCountHint(sheet: Sheet, role: Choice | undefined): Hint | null {
  const magic = magicAt(role?.casting ?? null, sheet.level ?? 1);
  if (!magic) return null;
  const cantrips = sheet.spells.filter(({ level }) => !level).length;
  const taken = sheet.spells.length - cantrips;
  if (taken > magic.prepared) return { kind: 'prepared', taken, allowed: magic.prepared };
  return cantrips > magic.cantrips
    ? { kind: 'cantrips', taken: cantrips, allowed: magic.cantrips }
    : null;
}

/** Tells whether a spell is already on a sheet, in one language or the other. */
export function spellOn(sheet: Sheet, { names }: Pick<SpellChoice, 'names'>): number {
  return sheet.spells.findIndex(({ name }) => names.some((known) => plain(known) === plain(name)));
}

/** Adds a complete spell to a sheet. */
export function addSpell(sheet: Sheet, spell: SpellContent): Sheet {
  const { name, level, effect, range, duration, description } = spell;
  return addLine(sheet, 'spells', { name, level, effect, range, duration, description });
}

/** The parts of a sheet that a change touched. */
export function changedParts(before: Sheet, after: Sheet): (keyof Sheet)[] {
  return (Object.keys(after) as (keyof Sheet)[]).filter(
    (part) => JSON.stringify(before[part]) !== JSON.stringify(after[part]),
  );
}
