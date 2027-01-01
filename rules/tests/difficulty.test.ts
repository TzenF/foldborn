import { describe, expect, it } from 'vitest';
import type { Creature, Side } from '../src/campaign.ts';
import {
  POWERS,
  difficultyOf,
  filledBy,
  forecastOf,
  hpOf,
  isCrowd,
  levelOf,
  nearestPower,
  powerText,
  rankOf,
  tooStrong,
  totalOf,
  withMore,
  xpOf,
} from '../src/difficulty.ts';
import { EMPTY_SHEET, type Sheet } from '../src/sheet.ts';

/** Makes a creature with a few numbers on its sheet. */
const creature = (id: string, side: Side, sheet: Partial<Sheet> = {}): Creature => ({
  id,
  side,
  name: id,
  player: '',
  figure: 'warrior',
  color: 'moss',
  imageId: null,
  pdfId: null,
  pdfName: null,
  sheet: { ...EMPTY_SHEET, ...sheet },
  version: 1,
});
const HEROES = ['brann', 'wren', 'isolde', 'oda'].map((id) => creature(id, 'hero', { level: 3 }));
const OGRE = creature('ogre', 'foe', { power: 2 });
const GHOUL = creature('ghoul', 'foe', { power: 1 });
const WRECKER = creature('wrecker', 'foe');
const WENNA = creature('wenna', 'other', { power: 5 });
const CAST = [...HEROES, OGRE, GHOUL, WRECKER, WENNA];

/** Puts some creatures on a map, several times if asked. */
const on = (...ids: readonly string[]) => ids.map((creatureId) => ({ creatureId }));
const ABBEY = on('brann', 'wren', 'isolde', 'oda', 'ogre', 'wrecker', 'wrecker', 'wrecker');

describe('the difficulty of a fight', () => {
  it('compares the enemies with what four players of level 3 can face', () => {
    const abbey = difficultyOf(CAST, [...ABBEY, ...on('wenna')]);
    expect(abbey.limits).toEqual([600, 900, 1600]);
    expect(abbey.foes.map(({ creature: { id }, count }) => [id, count])).toEqual([
      ['ogre', 1],
      ['wrecker', 3],
    ]);
    expect(totalOf(abbey.foes)).toBe(450);
    expect(rankOf(abbey, 450)).toBe('easy');
  });

  it('becomes moderate with two ghouls, then hard once the wreckers count', () => {
    const more = [...ABBEY, ...on('ghoul', 'ghoul')];
    const before = difficultyOf(CAST, more);
    expect(totalOf(before.foes)).toBe(850);
    expect(rankOf(before, 850)).toBe('moderate');
    const known = CAST.map((one) =>
      one === WRECKER ? { ...one, sheet: { ...one.sheet, power: 0.125 } } : one,
    );
    const after = difficultyOf(known, more);
    expect(totalOf(after.foes)).toBe(925);
    expect(rankOf(after, 925)).toBe('hard');
  });

  it('says what it becomes with the enemies in hand', () => {
    const { foes } = difficultyOf(CAST, ABBEY);
    expect(totalOf(withMore(foes, { creature: GHOUL, count: 2 }))).toBe(850);
    expect(totalOf(withMore(foes, { creature: OGRE, count: 1 }))).toBe(900);
    expect(withMore(foes, { creature: OGRE, count: 1 })).toHaveLength(2);
    expect(totalOf(foes)).toBe(450);
  });

  it('is summed up, with what does not count', () => {
    const fight = difficultyOf(CAST, ABBEY);
    const dragon = { creature: creature('dragon', 'foe', { power: 10 }), count: 1 };
    expect(forecastOf(fight)).toMatchObject({
      now: 450,
      then: 450,
      rank: 'easy',
      uncounted: [{ count: 3 }],
      strong: null,
      isCrowd: false,
    });
    expect(forecastOf(fight, dragon)).toMatchObject({
      now: 450,
      then: 6350,
      rank: 'beyond',
      strong: dragon,
    });
    expect(forecastOf(difficultyOf(CAST, on('wrecker'))).rank).toBeNull();
    expect(forecastOf(fight, { creature: GHOUL, count: 5 }).isCrowd).toBe(true);
  });

  it('changes of word just above a limit, never on it', () => {
    const fight = difficultyOf(CAST, ABBEY);
    expect([0, 600, 601, 900, 901, 1600, 1601].map((xp) => rankOf(fight, xp))).toEqual([
      'easy',
      'easy',
      'moderate',
      'moderate',
      'hard',
      'hard',
      'beyond',
    ]);
    expect([0, 300, 600, 750, 1250, 1600, 99_999].map((xp) => filledBy(fight, xp))).toEqual([
      0, 0.5, 1, 1.5, 2.5, 3, 3,
    ]);
  });

  it('counts the players of the map, or the whole group when none is there', () => {
    expect(difficultyOf(CAST, on('brann', 'ogre')).limits).toEqual([150, 225, 400]);
    expect(difficultyOf(CAST, on('ogre'))).toMatchObject({ isWholeGroup: true });
    expect(difficultyOf(CAST, on('ogre')).players).toHaveLength(4);
    expect(difficultyOf(CAST, ABBEY).isWholeGroup).toBe(false);
  });

  it('leaves out a player without a level, and says who', () => {
    const cast = [creature('brann', 'hero'), ...HEROES.slice(1), OGRE];
    const fight = difficultyOf(cast, on('ogre'));
    expect(fight.unknown.map(({ id }) => id)).toEqual(['brann']);
    expect(fight.limits).toEqual([450, 675, 1200]);
    const nobody = difficultyOf([creature('brann', 'hero'), OGRE], ABBEY);
    expect(nobody.players).toEqual([]);
    expect(filledBy(nobody, 450)).toBe(3);
  });

  it('warns about an enemy above the level of the group, and about too many of them', () => {
    const dragon = { creature: creature('dragon', 'foe', { power: 10 }), count: 1 };
    expect(tooStrong(HEROES, [{ creature: OGRE, count: 1 }, dragon])).toEqual([dragon]);
    expect(isCrowd(HEROES, [{ creature: WRECKER, count: 8 }])).toBe(false);
    expect(isCrowd(HEROES, [{ creature: WRECKER, count: 9 }])).toBe(true);
    const mixed = [HEROES[0]!, creature('new', 'hero', { level: 2 }), creature('x', 'hero')];
    expect(levelOf(mixed)).toBe(2);
    expect(levelOf([])).toBeNull();
  });
});

describe('the power of an enemy', () => {
  it('goes from 0 to 30 by way of three fractions, always worth more', () => {
    expect(POWERS).toHaveLength(34);
    expect(POWERS.slice(0, 5).map(powerText)).toEqual(['0', '1/8', '1/4', '1/2', '1']);
    const points = POWERS.map(xpOf);
    expect(points).toEqual([...points].sort((a, b) => a - b));
    expect(new Set(points).size).toBe(POWERS.length);
  });

  it('is suggested by the hit points, the smallest one when two are as close', () => {
    expect(nearestPower(11)).toBe(0.125);
    expect(nearestPower(1)).toBe(0);
    expect(nearestPower(45)).toBe(2);
    expect(nearestPower(5000)).toBe(30);
    expect(hpOf(0.125)).toEqual([5, 9, 17]);
    expect(hpOf(18)).toBeNull();
  });
});
