import { describe, expect, it } from 'vitest';
import { type Area, areaIn, cellsIn, layArea, pawnsOn } from '../src/effect-area.ts';
import { type Cell, MAX_SIDE, createBoard } from '../src/board.ts';
import type { Element } from '../src/elements.ts';
import {
  type MapState,
  NEW_PAWN,
  type Pawn,
  type Spot,
  isMapState,
  paintMap,
} from '../src/map-state.ts';
import { SPELLS } from '../src/spell-list.ts';

const EMPTY: MapState = {
  ...createBoard(8, 7, 'flagstone'),
  pawns: [],
  marks: [],
  fight: null,
  fog: null,
};
const MAGE = { x: 1, y: 3, size: 1 };

/** Creates a pawn. */
function pawn(id: string, x: number, y: number, part: Partial<Pawn> = {}): Pawn {
  return { ...NEW_PAWN, id, creatureId: id, number: 1, x, y, ...part };
}

/** Puts an element on some cells of an empty map. */
function withThings(element: Element, ...cells: readonly (readonly [number, number])[]): MapState {
  return paintMap(
    EMPTY,
    cells.map(([x, y]) => ({ x, y })),
    element,
  );
}

/** Lists the cells of an area aimed at a point. */
function aim(area: Area, to: Cell, state = EMPTY, from: Spot = MAGE): Cell[] {
  return cellsIn(state, layArea(area, from, to), from);
}

/** Draws some cells, one line of text per row. */
function drawn(cells: readonly Cell[]): string[] {
  return EMPTY.ground.map((row, y) =>
    [...row]
      .map((_, x) => (cells.some((cell) => cell.x === x && cell.y === y) ? 'x' : '.'))
      .join(''),
  );
}

describe('the shape of an area', () => {
  it('is round from a corner of a cell', () => {
    expect(drawn(aim({ shape: 'circle', size: 2 }, { x: 4.2, y: 2.8 }))).toEqual([
      '........',
      '...xx...',
      '..xxxx..',
      '..xxxx..',
      '...xx...',
      '........',
      '........',
    ]);
  });

  it('widens from the creature, who is not in its own cone', () => {
    expect(drawn(aim({ shape: 'cone', size: 3 }, { x: 7.5, y: 3.5 }))).toEqual([
      '........',
      '........',
      '....x...',
      '..xxx...',
      '....x...',
      '........',
      '........',
    ]);
  });

  it('is one cell wide for a line, whichever way it goes', () => {
    expect(drawn(aim({ shape: 'line', size: 4 }, { x: 7.5, y: 3.5 }))[3]).toBe('..xxxx..');
    expect(drawn(aim({ shape: 'line', size: 4 }, { x: 4.5, y: 0.5 }))).toEqual([
      '....x...',
      '...x....',
      '..x.....',
      '........',
      '........',
      '........',
      '........',
    ]);
  });

  it('stays straight on the cells for a square, odd or even', () => {
    expect(drawn(aim({ shape: 'square', size: 3 }, { x: 4.5, y: 3.5 }))).toEqual([
      '........',
      '........',
      '...xxx..',
      '...xxx..',
      '...xxx..',
      '........',
      '........',
    ]);
    expect(aim({ shape: 'square', size: 2 }, { x: 4, y: 3 })).toHaveLength(4);
  });

  it('stops at the edge of the map', () => {
    expect(aim({ shape: 'square', size: 4 }, { x: 0, y: 0 })).toHaveLength(4);
  });

  it('leaves a large creature from the cell closest to what it aims at', () => {
    const ogre = { x: 1, y: 2, size: 2 };
    const cells = aim({ shape: 'line', size: 3 }, { x: 7.5, y: 3.5 }, EMPTY, ogre);
    expect(drawn(cells)[3]).toBe('...xxx..');
    expect(cells).toHaveLength(3);
  });
});

describe('a wall', () => {
  const ball: Area = { shape: 'circle', size: 3 };
  const wall = [0, 1, 2, 3, 4, 5, 6].map((y) => [4, y] as const);

  it('protects what is behind it', () => {
    const cells = aim(ball, { x: 4, y: 3 }, withThings('stoneWall', ...wall));
    expect(cells.length).toBeGreaterThan(0);
    expect(cells.every(({ x }) => x < 4)).toBe(true);
  });

  it('lets the area go around its end', () => {
    const cells = aim(ball, { x: 4, y: 3 }, withThings('stoneWall', [4, 0], [4, 1], [4, 2]));
    expect(drawn(cells)).toEqual([
      '..xx....',
      '.xxx....',
      '.xxx....',
      '.xxxxxx.',
      '.xxxxxx.',
      '..xxxx..',
      '........',
    ]);
  });

  it('leaves no way between two that touch by a corner', () => {
    const cells = aim(ball, { x: 2, y: 2 }, withThings('rockWall', [3, 2], [2, 3]));
    expect(cells).toContainEqual({ x: 2, y: 2 });
    expect(cells).not.toContainEqual({ x: 3, y: 3 });
  });

  it.each(['door', 'window'] as const)('is also a %s', (element) => {
    const cells = aim(ball, { x: 4, y: 3 }, withThings(element, ...wall));
    expect(cells.some(({ x }) => x >= 4)).toBe(false);
  });

  it.each(['table', 'barrel', 'openDoor', 'gate', 'water', 'tree'] as const)(
    'is not a %s',
    (element) => {
      const cells = aim(ball, { x: 4, y: 3 }, withThings(element, ...wall));
      expect(cells).toEqual(aim(ball, { x: 4, y: 3 }));
    },
  );

  it('is not a door in which someone stands', () => {
    const state = { ...withThings('door', ...wall), pawns: [pawn('a', 4, 3)] };
    expect(pawnsOn(state, aim(ball, { x: 4, y: 3 }, state)).map(({ id }) => id)).toEqual(['a']);
  });
});

describe('who an area touches', () => {
  it('is everyone it covers, even by one cell, except the defeated', () => {
    const pawns = [
      pawn('ogre', 4, 0, { size: 2 }),
      pawn('hidden', 3, 3, { hidden: true }),
      pawn('dead', 2, 3, { hp: 0 }),
      pawn('far', 7, 6),
    ];
    const state = { ...EMPTY, pawns };
    const cells = aim({ shape: 'circle', size: 2 }, { x: 4, y: 3 }, state);
    expect(pawnsOn(state, cells).map(({ id }) => id)).toEqual(['ogre', 'hidden']);
  });

  it('counts who throws it, when they stand in the circle', () => {
    const state = { ...EMPTY, pawns: [pawn('mage', MAGE.x, MAGE.y)] };
    const cells = aim({ shape: 'circle', size: 2 }, { x: 2, y: 3 }, state);
    expect(pawnsOn(state, cells)).toHaveLength(1);
  });
});

describe('the area written in a text', () => {
  it.each([
    ['Un cône de feu de 4,50 m. Sauvegarde de Dextérité.', { shape: 'cone', size: 3 }],
    ['15 ft. cone', { shape: 'cone', size: 3 }],
    ['cône 9m', { shape: 'cone', size: 6 }],
    ['Dans un rayon de 6 m, sauvegarde de Dextérité', { shape: 'circle', size: 4 }],
    ['Un brouillard de 6 m de rayon', { shape: 'circle', size: 4 }],
    ['Une ligne de 30 m de long et 1,50 m de large', { shape: 'line', size: 20 }],
    ['30 ft. line', { shape: 'line', size: 6 }],
    ['Un carré de 6 m de côté', { shape: 'square', size: 4 }],
    ['A cloud with a radius of 300 feet', { shape: 'circle', size: MAX_SIDE }],
  ] as const)('is read in “%s”', (text, area) => {
    expect(areaIn(text)).toEqual(area);
  });

  it.each([
    '',
    'Portée 18 m',
    'Un cube de 6 m de côté au plus',
    'no larger than a 20-foot Cube',
    'the object sheds Bright Light in a 20-foot radius',
    'Un vent souffle en ligne, sur 18 m de long et 3 m de large',
    'Une ligne de 18 m de long et 3 m de large',
    'Rayon de lune',
    'Dans dix cubes de 3 m',
  ])('is not guessed in “%s”', (text) => {
    expect(areaIn(text)).toBeNull();
  });

  it('is the same in both languages for the spells one aims in a fight', () => {
    const [english, french] = [0, 1].map(
      (at) => new Map(SPELLS.map((spell) => [spell[2][0], areaIn(spell[9][at]!)])),
    );
    const known = {
      'Burning Hands': { shape: 'cone', size: 3 },
      'Cone of Cold': { shape: 'cone', size: 12 },
      Fireball: { shape: 'circle', size: 4 },
      'Ice Storm': { shape: 'circle', size: 4 },
      Shatter: { shape: 'circle', size: 2 },
      'Lightning Bolt': { shape: 'line', size: 20 },
      Sunbeam: { shape: 'line', size: 12 },
      Thunderwave: { shape: 'square', size: 3 },
      Web: { shape: 'square', size: 4 },
      Light: null,
      'Gust of Wind': null,
      'Fire Bolt': null,
    };
    for (const [name, area] of Object.entries(known)) {
      expect(english!.get(name), name).toEqual(area);
      expect(french!.get(name), name).toEqual(area);
    }
  });
});

describe('an area received from outside', () => {
  it('stays on the map', () => {
    const state = { ...EMPTY, pawns: [pawn('a', 0, 0)] };
    const { ground, things, pawns, marks } = state;
    const fight = {
      round: 1,
      active: 'a',
      order: [{ pawnId: 'a', initiative: 1, cells: null, freed: null }],
      moved: 0,
      whole: false,
      before: { ground, things, pawns, marks },
    };
    expect(isMapState({ ...state, fight: { ...fight, area: [{ x: 7, y: 6 }] } })).toBe(true);
    expect(isMapState({ ...state, fight: { ...fight, area: [{ x: 8, y: 0 }] } })).toBe(false);
  });
});
