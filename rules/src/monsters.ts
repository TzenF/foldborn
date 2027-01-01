import type { Both } from './both.ts';
import type { Figure } from './campaign.ts';
import { plain } from './choices.ts';
import { ABILITIES, EMPTY_SHEET, NEW_LINES, type Sheet } from './sheet.ts';

/** The kinds of monsters of the free rules: one of them, then all of them. */
export const KINDS = {
  aberration: { one: ['Aberration', 'Aberration'], all: ['Aberrations', 'Aberrations'] },
  beast: { one: ['Beast', 'Bête'], all: ['Beasts', 'Bêtes'] },
  celestial: { one: ['Celestial', 'Céleste'], all: ['Celestials', 'Célestes'] },
  construct: {
    one: ['Construct', 'Créature artificielle'],
    all: ['Constructs', 'Créatures artificielles'],
  },
  dragon: { one: ['Dragon', 'Dragon'], all: ['Dragons', 'Dragons'] },
  elemental: { one: ['Elemental', 'Élémentaire'], all: ['Elementals', 'Élémentaires'] },
  fey: { one: ['Fey', 'Fée'], all: ['Fey', 'Fées'] },
  fiend: { one: ['Fiend', 'Fiélon'], all: ['Fiends', 'Fiélons'] },
  giant: { one: ['Giant', 'Géant'], all: ['Giants', 'Géants'] },
  humanoid: { one: ['Humanoid', 'Humanoïde'], all: ['Humanoids', 'Humanoïdes'] },
  monstrosity: { one: ['Monstrosity', 'Monstruosité'], all: ['Monstrosities', 'Monstruosités'] },
  ooze: { one: ['Ooze', 'Vase'], all: ['Oozes', 'Vases'] },
  plant: { one: ['Plant', 'Plante'], all: ['Plants', 'Plantes'] },
  undead: { one: ['Undead', 'Mort-vivant'], all: ['Undead', 'Morts-vivants'] },
} as const satisfies Record<string, { readonly one: Both; readonly all: Both }>;
export type MonsterKind = keyof typeof KINDS;
export const MONSTER_KINDS = Object.keys(KINDS) as MonsterKind[];

/** The sizes of the rules, in the words a sheet uses (`sizeOf` reads them). */
export const SIZES = {
  tiny: ['Tiny', 'Minuscule'],
  small: ['Small', 'Petite'],
  medium: ['Medium', 'Moyenne'],
  large: ['Large', 'Grande'],
  huge: ['Huge', 'Très grande'],
  gargantuan: ['Gargantuan', 'Gigantesque'],
} as const satisfies Record<string, Both>;
export type MonsterSize = keyof typeof SIZES;

/** An attack of a monster, or anything else the fight has to follow, such as a breath that comes back. */
export type MonsterAttack = readonly [
  name: Both,
  bonus: string,
  damage: Both,
  range: Both,
  note: Both,
];

/** A monster of the free rules, ready to be copied. */
export interface ReadyMonster {
  readonly name: Both;
  /** Its French name is feminine: « la goule ». */
  readonly feminine?: true;
  readonly figure: Figure;
  readonly kind: MonsterKind;
  readonly size: MonsterSize;
  /** Some of them are small. */
  readonly orSmall?: true;
  /** What the rules call its challenge rating. */
  readonly power: number;
  /** In the order of a sheet: strength, dexterity, constitution, intelligence, wisdom, charisma. */
  readonly scores: readonly number[];
  readonly armor: number;
  readonly hp: number;
  readonly hitDice: string;
  /** In feet and in meters. */
  readonly speed: Both;
  readonly resistances?: Both;
  /** The numbers that the abilities alone do not give. */
  readonly corrected?: Sheet['corrected'];
  readonly attacks: readonly MonsterAttack[];
  /** One ability per line, the way a sheet keeps them. */
  readonly features: Both;
  /** The official text, whole and in English, one ability per line. */
  readonly text: string;
}

/** Fills in the sheet of a monster, in the language of the reader. */
export function monsterSheet(monster: Omit<ReadyMonster, 'text'>, language: 'en' | 'fr'): Sheet {
  const at = language === 'en' ? 0 : 1;
  return {
    ...EMPTY_SHEET,
    species: KINDS[monster.kind].one[at],
    size: SIZES[monster.size][at],
    power: monster.power,
    abilities: Object.fromEntries(
      ABILITIES.map((ability, index) => [ability, monster.scores[index]!]),
    ) as Sheet['abilities'],
    armor: monster.armor,
    hp: monster.hp,
    maxHp: monster.hp,
    hitDice: monster.hitDice,
    speed: monster.speed[at],
    resistances: monster.resistances?.[at] ?? '',
    features: monster.features[at],
    attacks: monster.attacks.map(([name, bonus, damage, range, note]) => ({
      ...NEW_LINES.attacks,
      name: name[at],
      bonus,
      damage: damage[at],
      range: range[at],
      note: note[at],
    })),
    corrected: monster.corrected ?? {},
  };
}

/** What a reader adds to the name of a monster when there are several: “Ghoul 2”, “Ghoul, copy”. */
const ADDED = /(?:, (?:copy|copie)|\s+\d+)+$/iu;

/** Finds the monster of the rules that has a name, in one language or the other, whatever its capitals and accents. */
export function monsterNamed(
  monsters: readonly ReadyMonster[],
  name: string,
): ReadyMonster | undefined {
  const wanted = plain(name.replace(ADDED, ''));
  // The rules have no plain goblin: the one everybody thinks of is the warrior.
  const names = [wanted, `${wanted} warrior`, `${wanted} guerrier`];
  return names
    .map((one) => monsters.find((monster) => monster.name.some((its) => plain(its) === one)))
    .find(Boolean);
}

/**
 * Finds the monster of the rules that an enemy was made from: it has its name, or its name begins with that one and
 * nobody changed its hit points, like “Ghoul of the abbey”.
 */
export function twinOf(
  monsters: readonly ReadyMonster[],
  name: string,
  maxHp: number | null,
): ReadyMonster | undefined {
  const twin = monsterNamed(monsters, name);
  if (twin) return twin;
  const words = name.trim().split(/[\s,]+/u);
  return words
    .map((_, at) => monsterNamed(monsters, words.slice(0, -at - 1).join(' ')))
    .find((monster) => monster && monster.hp === maxHp);
}
