import type { Truth } from './truth.ts';

/** The six abilities of a character, in the order of a sheet. */
export const ABILITIES = ['str', 'dex', 'con', 'int', 'wis', 'cha'] as const;
export type Ability = (typeof ABILITIES)[number];

/** Each skill and the ability it depends on. */
export const SKILLS = {
  acrobatics: 'dex',
  animalHandling: 'wis',
  arcana: 'int',
  athletics: 'str',
  deception: 'cha',
  history: 'int',
  insight: 'wis',
  intimidation: 'cha',
  investigation: 'int',
  medicine: 'wis',
  nature: 'int',
  perception: 'wis',
  performance: 'cha',
  persuasion: 'cha',
  religion: 'int',
  sleightOfHand: 'dex',
  stealth: 'dex',
  survival: 'wis',
} as const satisfies Record<string, Ability>;
export type Skill = keyof typeof SKILLS;
export const SKILL_NAMES = Object.keys(SKILLS) as Skill[];

export const COINS = ['pp', 'gp', 'ep', 'sp', 'cp'] as const;
export type Coin = (typeof COINS)[number];

/** Every number the sheet works out by itself, and that the reader may correct. */
export type Bonus =
  | 'proficiency'
  | 'initiative'
  | 'passive'
  | 'spellDc'
  | 'spellAttack'
  | `mod.${Ability}`
  | `save.${Ability}`
  | `skill.${Skill}`;
export const BONUSES: readonly Bonus[] = [
  'proficiency',
  'initiative',
  'passive',
  'spellDc',
  'spellAttack',
  ...ABILITIES.map((ability) => `mod.${ability}` as const),
  ...ABILITIES.map((ability) => `save.${ability}` as const),
  ...SKILL_NAMES.map((skill) => `skill.${skill}` as const),
];

/** A line of what a character carries: the game master may keep one from the players, such as a cursed ring. */
interface Carried {
  readonly secret: boolean;
}

export interface Attack extends Carried {
  readonly name: string;
  readonly bonus: string;
  readonly damage: string;
  readonly range: string;
  readonly note: string;
}

export interface Spell extends Carried {
  readonly name: string;
  /** From 0, for the spells without limit, to 9. */
  readonly level: number;
  readonly effect: string;
  readonly range: string;
  readonly duration: string;
  readonly description: string;
}

export interface Slots {
  readonly max: number;
  readonly used: number;
}

export interface Item extends Carried {
  readonly name: string;
  readonly quantity: number | null;
  readonly weight: number | null;
  readonly magic: boolean;
  /** What it hides, for the game master alone. */
  readonly hides: string;
  /** The thing the group found, when it comes from there: the number is then the same on both pages. */
  readonly lootId?: string;
  /** What it really is, when the application knows it: what it does, and whether the players know. */
  readonly truth?: Truth;
  /** Its bearer spent the time it takes to make it work. */
  readonly attuned?: boolean;
}

/** A line the reader adds for what the sheet does not foresee: oxygen, sanity, reputation… */
export interface Extra {
  readonly name: string;
  readonly value: string;
}

/** The parts of a sheet that are a long text. */
export const TEXTS = [
  'features',
  'feats',
  'languages',
  'proficiencies',
  'appearance',
  'personality',
  'ideals',
  'bonds',
  'flaws',
  'past',
  'allies',
  // How the game master plays someone: an innkeeper, a villain.
  'voice',
  'wants',
  'hides',
  'notes',
] as const;
export type SheetText = (typeof TEXTS)[number];

/** The parts of a sheet that are a few words. */
export const WORDS = [
  'species',
  'role',
  'subclass',
  'background',
  'alignment',
  'size',
  'armorNote',
  'speed',
  'hitDice',
  'resistances',
  // What the players read in place of the name; empty, they read the name itself.
  'shownName',
] as const;
export type SheetWord = (typeof WORDS)[number];

/** A character sheet. Everything may stay empty: it never prevents playing. */
export interface Sheet
  extends Readonly<Record<SheetWord, string>>, Readonly<Record<SheetText, string>> {
  readonly level: number | null;
  readonly xp: number | null;
  /** How strong an enemy is, from 0 to 30 with 1/8, 1/4 and 1/2 (`POWERS`): what the rules call a challenge rating. */
  readonly power: number | null;
  readonly abilities: Readonly<Record<Ability, number | null>>;
  /** The points of the background that no ability has received yet. */
  readonly pointsLeft: number;
  readonly saves: readonly Ability[];
  /** 1 for a skill the character is trained in, 2 for expertise. */
  readonly skills: Readonly<Partial<Record<Skill, 1 | 2>>>;
  /** The numbers corrected by hand, which replace those worked out. */
  readonly corrected: Readonly<Partial<Record<Bonus, number>>>;
  readonly hp: number | null;
  readonly maxHp: number | null;
  readonly tempHp: number | null;
  readonly armor: number | null;
  readonly hitDiceLeft: number | null;
  readonly deathSuccesses: number;
  readonly deathFailures: number;
  readonly inspiration: boolean;
  readonly attacks: readonly Attack[];
  readonly spellAbility: Ability | null;
  /** The slots of the levels 1 to 9. */
  readonly slots: readonly Slots[];
  readonly spells: readonly Spell[];
  readonly items: readonly Item[];
  readonly coins: Readonly<Record<Coin, number | null>>;
  readonly extras: readonly Extra[];
}

export const MAX_LEVEL = 20;
export const MAX_SCORE = 30;
export const SPELL_LEVELS = 9;
export const DEATH_SAVES = 3;
/** The points a background gives to the abilities. */
export const BACKGROUND_POINTS = 3;

/** The smallest and the largest value of every number written by hand. */
export const NUMBERS = {
  level: [1, MAX_LEVEL],
  xp: [0, 9_999_999],
  hp: [0, 9999],
  maxHp: [0, 9999],
  tempHp: [0, 9999],
  armor: [0, 99],
  hitDiceLeft: [0, 99],
} as const satisfies Partial<Record<keyof Sheet, readonly [number, number]>>;
export const MAX_QUANTITY = 99_999;
export const MAX_COINS = 9_999_999;
export const MAX_BONUS = 99;
export const MAX_LINES = 200;

/** The parts of a sheet that are a list, and what a new line of each holds. */
export const NEW_LINES = {
  attacks: { name: '', bonus: '', damage: '', range: '', note: '', secret: false } as Attack,
  spells: {
    name: '',
    level: 0,
    effect: '',
    range: '',
    duration: '',
    description: '',
    secret: false,
  } as Spell,
  items: {
    name: '',
    quantity: 1,
    weight: null,
    magic: false,
    secret: false,
    hides: '',
  } as Item,
  extras: { name: '', value: '' } as Extra,
};
export type Lines = keyof typeof NEW_LINES;

/** Gives the same empty value to each of these names. */
function each<K extends string, V>(names: readonly K[], value: V): Record<K, V> {
  return Object.fromEntries(names.map((name) => [name, value])) as Record<K, V>;
}

export const EMPTY_SHEET: Sheet = {
  ...each(WORDS, ''),
  ...each(TEXTS, ''),
  level: null,
  xp: null,
  power: null,
  abilities: each(ABILITIES, null),
  pointsLeft: 0,
  saves: [],
  skills: {},
  corrected: {},
  hp: null,
  maxHp: null,
  tempHp: null,
  armor: null,
  hitDiceLeft: null,
  deathSuccesses: 0,
  deathFailures: 0,
  inspiration: false,
  attacks: [],
  spellAbility: null,
  slots: Array.from({ length: SPELL_LEVELS }, () => ({ max: 0, used: 0 })),
  spells: [],
  items: [],
  coins: each(COINS, null),
  extras: [],
};

/** Completes a sheet saved before some of its parts existed. */
export function completeSheet(saved: Partial<Sheet>): Sheet {
  const sheet = { ...EMPTY_SHEET, ...saved };
  return {
    ...sheet,
    attacks: sheet.attacks.map((line) => ({ ...NEW_LINES.attacks, ...line })),
    spells: sheet.spells.map((line) => ({ ...NEW_LINES.spells, ...line })),
    items: sheet.items.map((line) => ({ ...NEW_LINES.items, ...line })),
  };
}

/** Adds numbers; one that is unknown makes the sum unknown. */
function sum(...parts: readonly (number | null)[]): number | null {
  return parts.reduce<number | null>(
    (total, part) => (total === null || part === null ? null : total + part),
    0,
  );
}

/** Works out a number from the rest of the sheet; null when what it needs is still empty. */
export function computed(sheet: Sheet, bonus: Bonus): number | null {
  /** Adds the training of a character, none to twice. */
  const trained = (times: number) => {
    const once = times ? valueOf(sheet, 'proficiency') : 0;
    return once === null ? null : once * times;
  };
  /** Reads what the ability used for spells adds. */
  const magic = () => (sheet.spellAbility ? valueOf(sheet, `mod.${sheet.spellAbility}`) : null);
  switch (bonus) {
    case 'proficiency':
      return sheet.level === null ? null : 2 + Math.floor((sheet.level - 1) / 4);
    case 'initiative':
      return valueOf(sheet, 'mod.dex');
    case 'passive':
      return sum(10, valueOf(sheet, 'skill.perception'));
    case 'spellDc':
      return sum(8, trained(1), magic());
    case 'spellAttack':
      return sum(trained(1), magic());
  }
  if (bonus.startsWith('skill.')) {
    const skill = bonus.slice('skill.'.length) as Skill;
    return sum(valueOf(sheet, `mod.${SKILLS[skill]}`), trained(sheet.skills[skill] ?? 0));
  }
  const ability = bonus.slice(bonus.indexOf('.') + 1) as Ability;
  if (bonus.startsWith('save.')) {
    return sum(valueOf(sheet, `mod.${ability}`), trained(sheet.saves.includes(ability) ? 1 : 0));
  }
  const score = sheet.abilities[ability];
  return score === null ? null : Math.floor((score - 10) / 2);
}

/** Returns the number to use: the one corrected by hand, else the one worked out. */
export function valueOf(sheet: Sheet, bonus: Bonus): number | null {
  return sheet.corrected[bonus] ?? computed(sheet, bonus);
}

/** Corrects a number by hand; null, or the number already worked out, goes back to the calculation. */
export function correct(sheet: Sheet, bonus: Bonus, value: number | null): Sheet {
  const { [bonus]: _, ...others } = sheet.corrected;
  const kept = value === null || value === computed(sheet, bonus);
  return { ...sheet, corrected: kept ? others : { ...others, [bonus]: value } };
}

/** Goes from untrained to trained, then to expertise, then back. */
export function trainSkill(sheet: Sheet, skill: Skill): Sheet {
  const { [skill]: current, ...others } = sheet.skills;
  if (current === 2) return { ...sheet, skills: others };
  return { ...sheet, skills: { ...others, [skill]: current ? 2 : 1 } };
}

/** Adds or removes the training of a saving throw. */
export function trainSave(sheet: Sheet, ability: Ability): Sheet {
  const saves = sheet.saves.includes(ability)
    ? sheet.saves.filter((other) => other !== ability)
    : [...sheet.saves, ability];
  return { ...sheet, saves };
}

/** Changes the maximum of hit points; a character who was not hurt stays so. */
export function changeMaxHp(sheet: Sheet, maxHp: number | null): Sheet {
  const unhurt = sheet.hp === null || sheet.hp === sheet.maxHp;
  const hp = unhurt || maxHp === null ? maxHp : Math.min(sheet.hp!, maxHp);
  return { ...sheet, maxHp, hp };
}

/** Takes or gives hit points one by one, between zero and the maximum. */
export function changeHp(sheet: Sheet, by: number): Sheet {
  const hp = Math.max(0, (sheet.hp ?? sheet.maxHp ?? 0) + by);
  return { ...sheet, hp: sheet.maxHp === null ? hp : Math.min(hp, sheet.maxHp) };
}

/** Adds an empty line at the end of a list, some of it already filled in. */
export function addLine<L extends Lines>(
  sheet: Sheet,
  list: L,
  filled: Partial<Sheet[L][number]> = {},
): Sheet {
  return { ...sheet, [list]: [...sheet[list], { ...NEW_LINES[list], ...filled }] };
}

/** Changes a part of one line of a list. */
export function changeLine<L extends Lines>(
  sheet: Sheet,
  list: L,
  at: number,
  part: Partial<Sheet[L][number]>,
): Sheet {
  const lines = sheet[list].map((line, index) => (index === at ? { ...line, ...part } : line));
  return { ...sheet, [list]: lines };
}

/** Takes one line out of a list. */
export function removeLine(sheet: Sheet, list: Lines, at: number): Sheet {
  return { ...sheet, [list]: sheet[list].filter((_, index) => index !== at) };
}

/** Spends a slot of a spell level, or takes one back. */
export function spendSlot<S extends Pick<Sheet, 'slots'>>(sheet: S, level: number, by: 1 | -1): S {
  return changeSlots(sheet, level, ({ max, used }) => ({ max, used: used + by }));
}

/** Changes how many slots a spell level has. */
export function changeMaxSlots(sheet: Sheet, level: number, max: number): Sheet {
  return changeSlots(sheet, level, ({ used }) => ({ max, used }));
}

/** Changes the slots of one level, never spending more than there are. */
function changeSlots<S extends Pick<Sheet, 'slots'>>(
  sheet: S,
  level: number,
  change: (slots: Slots) => Slots,
): S {
  const slots = sheet.slots.map((current, index) => {
    if (index !== level - 1) return current;
    const { max, used } = change(current);
    return { max, used: Math.min(Math.max(used, 0), max) };
  });
  return { ...sheet, slots };
}

/** Adds up the weight of everything carried; an item without quantity counts once. */
export function totalWeight(sheet: Sheet): number {
  const total = sheet.items.reduce(
    (weight, item) => weight + (item.weight ?? 0) * (item.quantity ?? 1),
    0,
  );
  return Math.round(total * 100) / 100;
}

/** Finds in a note when a power comes back: “Recharge 5-6”, or “Recharge 6” alone, but not “Recharge 6 hours”. */
const RECHARGE =
  /[\s,;(]*\brecharge\s*:?\s*([2-6](?=\s*[-–à]\s*6(?!\d))|6(?=\s*(?:[.,;)]|$)))(?:\s*[-–à]\s*6)?\)?[\s.,;]*/iu;

/** Takes out of a note when its power comes back: the least that a die of six must show; null when it never runs out. */
export function readRecharge(note: string): {
  readonly note: string;
  readonly recharge: number | null;
} {
  const found = RECHARGE.exec(note);
  return found
    ? { note: note.replace(RECHARGE, '').trim(), recharge: Number(found[1]) }
    : { note: note.trim(), recharge: null };
}

/** Joins a few words written by hand into sentences: a capital first, a full stop last, and nothing for an empty one. */
export function sentences(...texts: readonly string[]): string {
  return texts
    .map((text) => text.trim())
    .filter(Boolean)
    .map((text) => text[0]!.toLocaleUpperCase() + text.slice(1))
    .map((text) => (/[.!?…]$/u.test(text) ? text : `${text}.`))
    .join(' ');
}

/** Writes a bonus with its sign, as on a sheet. */
export function signed(value: number | null): string {
  if (value === null) return '';
  return value < 0 ? `−${-value}` : `+${value}`;
}

/** What a class, a species or a stat block lets someone do. */
export interface Power {
  /** Empty for a line that is only a sentence. */
  readonly name: string;
  readonly text: string;
}

/** The longest name of an ability, in words: past it, the line starts with a sentence. */
const NAME_WORDS = 6;

/** Splits a text of abilities, one per line: “Amphibious. It breathes air and water.” */
export function powersIn(...texts: readonly string[]): Power[] {
  return texts
    .flatMap((text) => text.split('\n'))
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const end = line.indexOf('. ');
      const name = end < 0 ? '' : line.slice(0, end + 1);
      return name && name.split(/\s+/u).length <= NAME_WORDS
        ? { name, text: line.slice(end + 2).trim() }
        : { name: '', text: line };
    });
}
