import { describe, expect, it } from 'vitest';
import { createBoard } from '../src/board.ts';
import {
  type MapState,
  NEW_PAWN,
  isMapState,
  movePawn,
  paintMap,
  pawnAt,
  placeGroup,
  placeParty,
  placePawn,
  putMark,
  removePawn,
  resizeMap,
  withSizes,
} from '../src/map-state.ts';

const EMPTY: MapState = {
  ...createBoard(6, 4, 'flagstone'),
  pawns: [],
  marks: [],
  fight: null,
  fog: null,
};

/** Places skeletons on the given columns of the first row. */
function skeletons(...columns: number[]): MapState {
  return columns.reduce(
    (state, x) =>
      placePawn(state, { id: `s${x}`, creatureId: 'skeleton', unique: false }, { x, y: 0 }),
    EMPTY,
  );
}

describe('pawns', () => {
  it('numbers a group and reuses a freed number', () => {
    const three = skeletons(0, 1, 2);
    expect(three.pawns.map(({ number }) => number)).toEqual([1, 2, 3]);
    const again = placePawn(
      removePawn(three, 's1'),
      { id: 'new', creatureId: 'skeleton', unique: false },
      { x: 5, y: 3 },
    );
    expect(again.pawns.at(-1)).toMatchObject({ id: 'new', number: 2 });
  });

  it('moves a character that is already on the map instead of doubling it', () => {
    const brann = { creatureId: 'brann', unique: true };
    const once = placePawn(EMPTY, { ...brann, id: 'a' }, { x: 0, y: 0 });
    const twice = placePawn(once, { ...brann, id: 'b' }, { x: 3, y: 2 });
    expect(twice.pawns).toEqual([
      { ...NEW_PAWN, id: 'a', creatureId: 'brann', number: 1, x: 3, y: 2 },
    ]);
  });

  it('cannot enter a wall, a rock, a taken cell or leave the board', () => {
    const state = paintMap(
      paintMap(skeletons(0, 1), [{ x: 2, y: 0 }], 'stoneWall'),
      [{ x: 3, y: 0 }],
      'rock',
    );
    for (const x of [1, 2, 3, 6]) expect(movePawn(state, 's0', { x, y: 0 })).toBe(state);
    expect(movePawn(state, 's0', { x: 4, y: 0 }).pawns[0]).toMatchObject({ x: 4, y: 0 });
  });

  it('can stand in a doorway, in water and in tall grass', () => {
    for (const element of ['door', 'water', 'tallGrass'] as const) {
      const state = paintMap(skeletons(0), [{ x: 1, y: 1 }], element);
      expect(movePawn(state, 's0', { x: 1, y: 1 })).not.toBe(state);
    }
  });

  it('is never walled in: the cell under a pawn stays free', () => {
    const state = paintMap(
      skeletons(1),
      [
        { x: 0, y: 0 },
        { x: 1, y: 0 },
      ],
      'stoneWall',
    );
    expect(state.things[0]).toBe('#.....');
  });

  it('cannot be placed on a column', () => {
    const state = paintMap(EMPTY, [{ x: 2, y: 2 }], 'column');
    const pawn = { id: 'a', creatureId: 'brann', unique: true };
    expect(placePawn(state, pawn, { x: 2, y: 2 })).toBe(state);
  });

  it('leaves the map when its cell disappears', () => {
    const state = resizeMap(skeletons(0, 5), 5, 4, 'grass');
    expect(state.pawns.map(({ id }) => id)).toEqual(['s0']);
  });
});

describe('a group', () => {
  const ids = ['a', 'b', 'c', 'd', 'e', 'f'];

  it('stands around the cell, numbered, on free cells and on the same side of the wall', () => {
    const wall = [0, 1, 2, 3].map((y) => ({ x: 3, y }));
    const board = paintMap(EMPTY, wall, 'stoneWall');
    const brann = placePawn(board, { id: 'z', creatureId: 'brann', unique: true }, { x: 1, y: 1 });
    const state = placeGroup(brann, { creatureId: 'skeleton' }, ids, { x: 2, y: 1 });
    const placed = state.pawns.slice(1);
    expect(placed.map(({ number }) => number)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(placed.every(({ x }) => x < 3)).toBe(true);
    expect(isMapState(state)).toBe(true);
  });

  it('leaves out those that have no room, and stays away from a wall', () => {
    const wall = [0, 1, 2, 3].map((y) => ({ x: 1, y }));
    const board = paintMap(EMPTY, wall, 'stoneWall');
    const group = { creatureId: 'skeleton', hidden: true };
    expect(placeGroup(board, group, ids, { x: 0, y: 0 }).pawns).toHaveLength(4);
    expect(placeGroup(board, group, ids, { x: 1, y: 0 })).toBe(board);
  });
});

describe('a large creature', () => {
  const ogre = { id: 'o', creatureId: 'ogre', unique: false, size: 2 };

  it('takes four cells, all of them free', () => {
    const state = placePawn(skeletons(3), ogre, { x: 0, y: 0 });
    expect(pawnAt(state, { x: 1, y: 1 })?.id).toBe('o');
    expect(movePawn(state, 'o', { x: 2, y: 0 })).toBe(state); // the skeleton is in the way
    expect(movePawn(state, 'o', { x: 5, y: 0 })).toBe(state); // half outside
    expect(movePawn(state, 's3', { x: 1, y: 1 })).toBe(state);
    expect(movePawn(state, 'o', { x: 1, y: 1 }).pawns.at(-1)).toMatchObject({ x: 1, y: 1 });
  });

  it('grows where it stands when its sheet changes, if there is room', () => {
    const corner = placePawn(EMPTY, { ...ogre, size: 1 }, { x: 5, y: 3 });
    const grown = withSizes(corner, () => 2);
    expect(grown.pawns[0]).toMatchObject({ x: 4, y: 2, size: 2 });
    expect(isMapState(grown)).toBe(true);
    expect(withSizes(grown, () => 2)).toBe(grown);
    const stuck = paintMap(corner, [{ x: 4, y: 2 }], 'stoneWall');
    expect(withSizes(stuck, () => 2)).toBe(stuck);
  });

  it('leaves the map when a part of it falls outside', () => {
    const state = placePawn(EMPTY, ogre, { x: 3, y: 0 });
    expect(resizeMap(state, 4, 4, 'grass').pawns).toEqual([]);
  });
});

describe('a whole party', () => {
  /** Prepares some players to place. */
  const party = (...names: string[]) =>
    names.map((name) => ({ id: name, creatureId: `hero ${name}`, unique: true }));

  it('arrives around the cell, each on its own, on the same side of the wall', () => {
    const walled = paintMap(
      EMPTY,
      [0, 1, 2, 3].map((y) => ({ x: 2, y })),
      'stoneWall',
    );
    const { pawns } = placeParty(walled, party('a', 'b', 'c', 'd'), { x: 1, y: 1 });
    expect(pawns[0]).toMatchObject({ id: 'a', x: 1, y: 1 });
    expect(new Set(pawns.map(({ x, y }) => `${x},${y}`)).size).toBe(4);
    expect(pawns.every(({ x }) => x < 2)).toBe(true);
  });

  it('leaves alone who was already there, and out who has no room', () => {
    const before = placePawn(EMPTY, party('b')[0]!, { x: 5, y: 3 });
    const room = paintMap(
      before,
      [
        { x: 1, y: 0 },
        { x: 1, y: 1 },
        { x: 0, y: 2 },
      ],
      'stoneWall',
    );
    const { pawns } = placeParty(room, party('a', 'b', 'c', 'd'), { x: 0, y: 0 });
    expect(pawns.map(({ id, x, y }) => [id, x, y])).toEqual([
      ['b', 5, 3],
      ['a', 0, 0],
      ['c', 0, 1],
    ]);
  });

  it('does not come into a wall', () => {
    const wall = paintMap(EMPTY, [{ x: 0, y: 0 }], 'stoneWall');
    expect(placeParty(wall, party('a'), { x: 0, y: 0 })).toBe(wall);
  });
});

describe('a defeated creature', () => {
  it('leaves its cell to others, who are the ones found there', () => {
    const [first, second] = skeletons(0, 1).pawns;
    const state = { ...EMPTY, pawns: [{ ...first!, hp: 0 }, second!] };
    const moved = movePawn(state, second!.id, { x: 0, y: 0 });
    expect(pawnAt(moved, { x: 0, y: 0 })?.id).toBe(second!.id);
    expect(isMapState(moved)).toBe(true);
  });
});

describe('a mark', () => {
  const trap = { id: 'm', kind: 'trap', text: 'Spikes', shown: false, x: 1, y: 1 } as const;

  it('is alone on its cell, and leaves with it', () => {
    const state = putMark(putMark(EMPTY, trap), { ...trap, id: 'n', kind: 'note' });
    expect(state.marks.map(({ id }) => id)).toEqual(['n']);
    expect(putMark(EMPTY, { ...trap, x: 6 })).toBe(EMPTY);
    expect(isMapState({ ...EMPTY, marks: [trap, { ...trap, id: 'n' }] })).toBe(false);
  });
});

describe('a state received from outside', () => {
  const [first, second] = skeletons(0, 1).pawns as [MapState['pawns'][0], MapState['pawns'][0]];

  it('is accepted when it follows the rules', () => {
    expect(isMapState(skeletons(0, 1))).toBe(true);
  });

  it.each([
    ['two pawns on one cell', { ...EMPTY, pawns: [first, { ...second, x: 0 }] }],
    ['the same pawn twice', { ...EMPTY, pawns: [first, { ...second, id: first.id }] }],
    ['the same number twice', { ...EMPTY, pawns: [first, { ...second, number: 1 }] }],
    ['a pawn outside', { ...EMPTY, pawns: [{ ...first, x: 6 }] }],
    [
      'a pawn in a wall',
      { ...EMPTY, things: ['#.....', ...EMPTY.things.slice(1)], pawns: [first] },
    ],
    ['a broken board', { ...EMPTY, ground: ['dd'], things: ['..'] }],
  ])('is refused with %s', (_, state) => {
    expect(isMapState(state)).toBe(false);
  });
});
