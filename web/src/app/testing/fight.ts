import type { Campaign, Creature } from '@rules/campaign';
import { type Difficulty, type Foes, difficultyOf } from '@rules/difficulty';
import { type MapState, NEW_PAWN } from '@rules/map-state';
import { EMPTY_SHEET, type Sheet } from '@rules/sheet';
import { BRANN, CRYPT, MILL, SKELETON } from './samples';

/** Makes an enemy with a few lines of its sheet. */
export const foe = (id: string, name: string, sheet: Partial<Sheet> = {}): Creature => ({
  ...SKELETON,
  id,
  name,
  sheet: { ...EMPTY_SHEET, ...sheet },
});

/** Four players of level 3: they can face 600, 900 then 1,600 experience points. */
export const GROUP: readonly Creature[] = ['Brann', 'Wren', 'Isolde', 'Oda'].map((name) => ({
  ...BRANN,
  id: name.toLowerCase(),
  name,
  sheet: { ...EMPTY_SHEET, level: 3, maxHp: 25, hp: name === 'Brann' ? 16 : 25 },
}));
/** Worth 450 experience points. */
export const OGRE = foe('ogre', 'Ogre', { power: 2, maxHp: 68 });
/** Worth 200 experience points. */
export const GHOUL = foe('ghoul', 'Ghoul', { power: 1, maxHp: 22 });
/** Nobody chose its power yet. */
export const WRECKER = foe('wrecker', 'Wrecker', { maxHp: 11 });
export const CREATURES: readonly Creature[] = [...GROUP, OGRE, WRECKER, GHOUL];

/** Places some creatures in a row. */
export const pawnsOf = (...ids: readonly string[]): MapState['pawns'] =>
  ids.map((creatureId, at) => ({
    ...NEW_PAWN,
    id: `pawn-${at}`,
    creatureId,
    number: 1,
    x: 1 + (at % 4),
    y: 1 + Math.floor(at / 4),
  }));

/** A campaign whose crypt holds some creatures. */
export const abbey = (...ids: readonly string[]): Campaign => ({
  ...MILL,
  creatures: [...CREATURES],
  maps: [{ ...CRYPT, pawns: [...pawnsOf(...ids)] }],
});

/** The whole group, and some enemies. */
export const fightOf = (...foes: readonly string[]): Difficulty =>
  difficultyOf(CREATURES, pawnsOf(...GROUP.map(({ id }) => id), ...foes));

/** A few times the same enemy. */
export const some = (creature: Creature, count = 1): Foes => ({ creature, count });
