import { describe, expect, it } from 'vitest';
import type { Side } from '../src/campaign.ts';
import { type MapState, NEW_PAWN, type Pawn } from '../src/map-state.ts';
import { distance, reach, sizeOf, speedOf } from '../src/moves.ts';

const SIDES: Record<string, Side> = { brann: 'hero', wren: 'hero', skeleton: 'foe', mira: 'other' };

/** Builds a map from rows of characters: `~` is mud, `v` a chasm; the rest is what stands on stone. */
function map(rows: string[], ...pawns: Partial<Pawn>[]): MapState {
  return {
    ground: rows.map((row) => row.replace(/[^~v]/g, 'd').replace(/~/g, 'u')),
    things: rows.map((row) => row.replace(/[~v]/g, '.')),
    pawns: pawns.map((pawn, at) => ({
      ...NEW_PAWN,
      id: `${at}`,
      creatureId: 'brann',
      number: at + 1,
      x: 0,
      y: 0,
      ...pawn,
    })),
    marks: [],
    fight: null,
    fog: null,
  };
}

/** Draws where the first pawn can stop, with the cost of each cell. */
function drawn(state: MapState, cells: number): string[] {
  const steps = reach(state, state.pawns[0]!, cells, (id) => SIDES[id]);
  return state.ground.map((row, y) =>
    [...row]
      .map((_, x) => steps.find((step) => step.x === x && step.y === y)?.cost ?? '.')
      .join(''),
  );
}

describe('where a pawn can go', () => {
  const wide = ['.....', '.....', '.....', '.....', '.....'];
  const middle = { x: 2, y: 2 };

  // Ten situations counted by hand.
  it.each<[string, MapState, number, string[]]>([
    [
      'a diagonal counts for one',
      map(wide, middle),
      1,
      ['.....', '.111.', '.1.1.', '.111.', '.....'],
    ],
    [
      'it stops at the edge of the map',
      map(wide, { x: 0, y: 0 }),
      2,
      ['.12..', '112..', '222..', '.....', '.....'],
    ],
    [
      'a wall is walked around, and its corner is not cut',
      map(['....', '.#..', '....', '....'], { x: 0, y: 1 }),
      2,
      ['12..', '....', '12..', '22..'],
    ],
    [
      'two walls touching by a corner close the way',
      map(['.#..', '#...', '....', '....'], { x: 0, y: 0 }),
      6,
      ['....', '....', '....', '....'],
    ],
    [
      'a closed door stops it',
      map(['..#.', '..+.', '..#.', '..#.'], { x: 1, y: 1 }),
      3,
      ['11..', '1...', '11..', '22..'],
    ],
    [
      'an open door lets it through',
      map(['..#.', '../.', '..#.', '..#.'], { x: 1, y: 1 }),
      2,
      ['11..', '1.12', '11..', '22..'],
    ],
    [
      'mud costs twice',
      map(['....', '.~~.', '.~~.', '....'], { x: 0, y: 1 }),
      3,
      ['1123', '.233', '12..', '223.'],
    ],
    [
      'a chasm is not somewhere to walk',
      map(['.v..', '.v..', '.v..', '.v..'], { x: 0, y: 0 }),
      6,
      ['....', '1...', '2...', '3...'],
    ],
    [
      'a friend is crossed without stopping there',
      map(['#####', '.....', '#####', '#####'], { x: 0, y: 1 }, { creatureId: 'wren', x: 1, y: 1 }),
      3,
      ['.....', '..23.', '.....', '.....'],
    ],
    [
      'an enemy closes the way, unless it is defeated',
      map(
        ['#####', '.....', '#####', '#####'],
        { x: 1, y: 1 },
        { creatureId: 'skeleton', x: 2, y: 1 },
        { creatureId: 'skeleton', x: 0, y: 1, hp: 0 },
      ),
      3,
      ['.....', '1....', '.....', '.....'],
    ],
  ])('%s', (_, state, cells, expected) => {
    expect(drawn(state, cells)).toEqual(expected);
  });

  it('lets a neutral character be crossed by both sides', () => {
    const corridor = ['####', '....', '####', '####'];
    for (const creatureId of ['brann', 'skeleton']) {
      const state = map(corridor, { creatureId, x: 0, y: 1 }, { creatureId: 'mira', x: 1, y: 1 });
      expect(drawn(state, 3)[1]).toBe('..23');
    }
  });

  it('takes a large creature through two cells, never through one', () => {
    const ogre = { creatureId: 'skeleton', size: 2, x: 0, y: 1 };
    const narrow = ['..#..', '..#..', '.....', '..#..', '..#..'];
    const large = ['..#..', '.....', '.....', '..#..', '..#..'];
    expect(drawn(map(narrow, ogre), 6).join('')).not.toMatch(/\d\d/);
    expect(drawn(map(large, ogre), 6)[1]).toBe('.123.');
  });
});

describe('measures', () => {
  it('counts from the closest cells of both creatures', () => {
    expect(distance({ x: 0, y: 0 }, { x: 3, y: 1 })).toBe(3);
    expect(distance({ x: 0, y: 0, size: 2 }, { x: 3, y: 2 })).toBe(2);
    expect(distance({ x: 4, y: 4 }, { x: 1, y: 1, size: 3 })).toBe(1);
    expect(distance({ x: 1, y: 1, size: 2 }, { x: 2, y: 2 })).toBe(0);
  });

  it.each([
    ['9 m', 6],
    ['30 ft.', 6],
    ['9 mètres', 6],
    ['7,5 m', 5],
    ['25 feet', 5],
    ['9m, vol 18m', 6],
    ['Walk 40 ft.', 8],
    ['30', null],
    ['fast', null],
    ['', null],
  ])('reads the speed “%s”', (text, cells) => {
    expect(speedOf(text)).toBe(cells);
  });

  it.each([
    ['Medium', 1],
    ['Moyenne', 1],
    ['', 1],
    ['1,80 m', 1],
    ['Large', 2],
    ['Grande', 2],
    ['Très grande', 3],
    ['Huge', 3],
    ['Gigantesque', 4],
    ['Gargantuan', 4],
  ])('reads the size “%s”', (text, cells) => {
    expect(sizeOf(text)).toBe(cells);
  });
});
