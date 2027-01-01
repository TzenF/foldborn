import type { Creature } from './campaign.ts';
import type { Pawn } from './map-state.ts';
import { MAX_LEVEL } from './sheet.ts';

/**
 * What the 2024 rules say of each power, which they call a challenge rating: the experience points an enemy is worth,
 * then the hit points of the official monsters, the weakest one, the one in the middle and the toughest one.
 */
const TABLE: readonly (readonly [
  power: number,
  xp: number,
  hp?: readonly [least: number, middle: number, most: number],
])[] = [
  [0, 10, [1, 3, 13]],
  [0.125, 25, [5, 9, 17]],
  [0.25, 50, [9, 13, 22]],
  [0.5, 100, [11, 21, 33]],
  [1, 200, [21, 26, 45]],
  [2, 450, [27, 45, 85]],
  [3, 700, [45, 65, 90]],
  [4, 1100, [45, 76, 120]],
  [5, 1800, [67, 104, 147]],
  [6, 2300, [81, 123, 152]],
  [7, 2900, [119, 126, 168]],
  [8, 3900, [85, 136, 184]],
  [9, 5000, [123, 161, 200]],
  [10, 5900, [136, 178, 229]],
  [11, 7200, [168, 199, 248]],
  [12, 8400, [170, 170, 178]],
  [13, 10_000, [172, 195, 230]],
  [14, 11_500, [184, 195, 228]],
  [15, 13_000, [187, 207, 247]],
  [16, 15_000, [212, 220, 262]],
  [17, 18_000, [199, 243, 356]],
  [18, 20_000],
  [19, 22_000, [287, 287, 287]],
  [20, 25_000, [332, 333, 337]],
  [21, 33_000, [297, 315, 367]],
  [22, 41_000, [402, 402, 444]],
  [23, 50_000, [468, 481, 481]],
  [24, 62_000, [507, 507, 546]],
  [25, 75_000],
  [26, 90_000],
  [27, 105_000],
  [28, 120_000],
  [29, 135_000],
  [30, 155_000, [697, 697, 697]],
];

/** Every power an enemy can have, from the weakest to the strongest. */
export const POWERS: readonly number[] = TABLE.map(([power]) => power);

/** What a character of each level can face: an easy fight, a moderate one, a hard one, in experience points. */
const BUDGETS: readonly (readonly [easy: number, moderate: number, hard: number])[] = [
  [50, 75, 100],
  [100, 150, 200],
  [150, 225, 400],
  [250, 375, 500],
  [500, 750, 1100],
  [600, 1000, 1400],
  [750, 1300, 1700],
  [1000, 1700, 2100],
  [1300, 2000, 2600],
  [1600, 2300, 3100],
  [1900, 2900, 4100],
  [2200, 3700, 4700],
  [2600, 4200, 5400],
  [2900, 4900, 6200],
  [3300, 5400, 7800],
  [3800, 6100, 9800],
  [4500, 7200, 11_700],
  [5000, 8700, 14_200],
  [5500, 10_700, 17_200],
  [6400, 13_200, 22_000],
];

/** How hard a fight is, from the easiest to what the rules advise against. */
export const RANKS = ['easy', 'moderate', 'hard', 'beyond'] as const;
export type Rank = (typeof RANKS)[number];

/** How many enemies for each player make the turns long and the group overwhelmed. */
const CROWD = 2;

/** The same enemy, as many times as it stands on the map. */
export interface Foes {
  readonly creature: Pick<Creature, 'id' | 'name' | 'sheet'>;
  readonly count: number;
}

/** Everything that decides whether a fight is easy or hard. */
export interface Difficulty {
  /** No player is on the map: everyone in the campaign counts. */
  readonly isWholeGroup: boolean;
  /** The players who count: those who have a level. */
  readonly players: readonly Creature[];
  /** Those left out, because their level is unknown. */
  readonly unknown: readonly Creature[];
  /** What these players can face, in experience points: easy, moderate, hard. */
  readonly limits: readonly [easy: number, moderate: number, hard: number];
  readonly foes: readonly Foes[];
}

/** Writes a power the way the rules do: “1/8”, “3”. */
export function powerText(power: number): string {
  return power > 0 && power < 1 ? `1/${1 / power}` : `${power}`;
}

/** Counts the experience points an enemy is worth. */
export function xpOf(power: number): number {
  return TABLE.find(([one]) => one === power)?.[1] ?? 0;
}

/** Gives the hit points of the official monsters of a power; null when there are none. */
export function hpOf(power: number): readonly [least: number, middle: number, most: number] | null {
  return TABLE.find(([one]) => one === power)?.[2] ?? null;
}

/** Finds the power whose middle monster has the closest hit points; the smallest one when two are as close. */
export function nearestPower(hp: number): number {
  /** Measures how far the middle monster of a power is. */
  const gap = (power: number) => Math.abs((hpOf(power)?.[1] ?? Infinity) - hp);
  return POWERS.reduce((best, power) => (gap(power) < gap(best) ? power : best));
}

/** Gathers who will fight on a map: the players placed there, or the whole group when none is, and every enemy. */
export function difficultyOf(
  creatures: readonly Creature[],
  pawns: readonly Pick<Pawn, 'creatureId'>[],
): Difficulty {
  const heroes = creatures.filter(({ side }) => side === 'hero');
  const here = heroes.filter(({ id }) => pawns.some(({ creatureId }) => creatureId === id));
  const group = here.length ? here : heroes;
  const players = group.filter(({ sheet }) => sheet.level !== null);
  const budgets = players.map(
    ({ sheet }) => BUDGETS[Math.min(Math.max(sheet.level!, 1), MAX_LEVEL) - 1]!,
  );
  /** Adds up what every player can face for one difficulty. */
  const limit = (rank: 0 | 1 | 2) => budgets.reduce((sum, budget) => sum + budget[rank], 0);
  return {
    isWholeGroup: !here.length,
    players,
    unknown: group.filter((one) => !players.includes(one)),
    limits: [limit(0), limit(1), limit(2)],
    foes: creatures
      .filter(({ side }) => side === 'foe')
      .map((creature) => ({
        creature,
        count: pawns.filter(({ creatureId }) => creatureId === creature.id).length,
      }))
      .filter(({ count }) => count),
  };
}

/** Adds some enemies to those of the map, to know the fight before they are placed. */
export function withMore(foes: readonly Foes[], { creature, count }: Foes): readonly Foes[] {
  const isHere = foes.some((one) => one.creature.id === creature.id);
  if (!isHere) return [...foes, { creature, count }];
  return foes.map((one) =>
    one.creature.id === creature.id ? { creature, count: one.count + count } : one,
  );
}

/** Adds up the experience points of some enemies; those without a power count for nothing. */
export function totalOf(foes: readonly Foes[]): number {
  return foes.reduce((sum, { creature, count }) => {
    const { power } = creature.sheet;
    return sum + (power === null ? 0 : xpOf(power) * count);
  }, 0);
}

/** Says how hard a fight worth some experience points is. */
export function rankOf({ limits }: Pick<Difficulty, 'limits'>, xp: number): Rank {
  const at = limits.findIndex((limit) => xp <= limit);
  return RANKS[at < 0 ? limits.length : at]!;
}

/** Says how much of the three parts of the gauge a fight fills, from 0 to 3. */
export function filledBy({ limits }: Pick<Difficulty, 'limits'>, xp: number): number {
  const at = limits.findIndex((limit) => xp <= limit);
  if (at < 0) return limits.length;
  const from = at ? limits[at - 1]! : 0;
  return limits[at]! > from ? at + (xp - from) / (limits[at]! - from) : at;
}

/** Gives the level of a group: the average one, rounded down; null when nobody has one. */
export function levelOf(players: readonly Pick<Creature, 'sheet'>[]): number | null {
  const levels = players.flatMap(({ sheet }) => (sheet.level === null ? [] : [sheet.level]));
  if (!levels.length) return null;
  return Math.floor(levels.reduce((sum, level) => sum + level, 0) / levels.length);
}

/** Finds the enemies who can bring a player down in a single blow: their power is above the level of the group. */
export function tooStrong(players: Difficulty['players'], foes: readonly Foes[]): readonly Foes[] {
  const level = levelOf(players);
  return foes.filter(({ creature: { sheet } }) => level !== null && (sheet.power ?? 0) > level);
}

/** Tells whether the enemies are so many that they overwhelm the group and make the turns long. */
export function isCrowd(players: Difficulty['players'], foes: readonly Foes[]): boolean {
  return foes.reduce((sum, { count }) => sum + count, 0) > players.length * CROWD;
}

/** What to tell about a fight, as it is or with a few enemies more. */
export interface Forecast {
  /** The enemies counted one by one, those in hand included. */
  readonly foes: readonly Foes[];
  /** Their experience points, without those in hand, then with them. */
  readonly now: number;
  readonly then: number;
  /** Null when no enemy has a power. */
  readonly rank: Rank | null;
  /** The enemies without a power. */
  readonly uncounted: readonly Foes[];
  /** The strongest enemy, when a single blow can bring a player down. */
  readonly strong: Foes | null;
  readonly isCrowd: boolean;
}

/** Sums up a fight, with the enemies in hand if there are any. */
export function forecastOf(fight: Difficulty, more: Foes | null = null): Forecast {
  const foes = more ? withMore(fight.foes, more) : fight.foes;
  const uncounted = foes.filter(({ creature }) => creature.sheet.power === null);
  const then = totalOf(foes);
  const strong = tooStrong(fight.players, foes);
  return {
    foes,
    now: totalOf(fight.foes),
    then,
    rank: uncounted.length === foes.length ? null : rankOf(fight, then),
    uncounted,
    strong: strong.length
      ? strong.reduce((a, b) => (b.creature.sheet.power! > a.creature.sheet.power! ? b : a))
      : null,
    isCrowd: isCrowd(fight.players, foes),
  };
}
