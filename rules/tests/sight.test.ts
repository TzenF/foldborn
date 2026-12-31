import { describe, expect, it } from 'vitest';
import type { Board } from '../src/board.ts';
import { symbolOf } from '../src/elements.ts';
import { type Pawn, type Setting, NEW_PAWN } from '../src/map-state.ts';
import { MODELS } from '../src/models.ts';
import { isClear, sight } from '../src/sight.ts';

/** Reads a small map: `#` is a wall, `+` a door, `/` an open one, `F` a window, `G` a gate, `T` a table. */
function map(...things: string[]): Setting {
  return {
    ground: things.map((row) => symbolOf('flagstone').repeat(row.length)),
    things,
    pawns: [],
    marks: [],
  };
}

/** Draws what is seen from some cells: the things in sight, a space for the rest. */
function seen(
  state: Setting,
  eyes: [x: number, y: number, size?: number][],
  far: number | null = null,
) {
  const spots = eyes.map(([x, y, size = 1]) => ({ x, y, size }));
  return sight(state, spots, far).map((row, y) =>
    row.map((isSeen, x) => (isSeen ? state.things[y]![x] : ' ')).join(''),
  );
}

describe('a straight line', () => {
  /** Tells whether a line crosses a map without a wall. */
  const goes = (from: [number, number], to: [number, number], ...rows: string[]) =>
    isClear({ x: from[0], y: from[1] }, { x: to[0], y: to[1] }, (x, y) => rows[y]?.[x] === '#');

  it('is stopped by the cells it crosses, in every direction', () => {
    expect(goes([0.5, 0.5], [4.5, 0.5], '.....')).toBe(true);
    expect(goes([0.5, 0.5], [4.5, 0.5], '..#..')).toBe(false);
    expect(goes([4.5, 0.5], [0.5, 0.5], '..#..')).toBe(false);
    expect(goes([0.5, 2.5], [0.5, 0.5], '.', '#', '.')).toBe(false);
  });

  it('goes past the corner of a wall, but not between two walls that touch there', () => {
    expect(goes([0.5, 0.5], [2.5, 2.5], '.#.', '...', '...')).toBe(true);
    expect(goes([0.5, 0.5], [2.5, 2.5], '.#.', '#..', '...')).toBe(false);
    expect(goes([2.5, 0.5], [0.5, 2.5], '.#.', '..#', '...')).toBe(false);
  });
});

describe('what a creature sees', () => {
  it('stops at the walls and at the closed doors, which it sees', () => {
    const room = map('#######', '#..#..#', '#..+..#', '#..#..#', '#######');
    expect(seen(room, [[1, 1]])).toEqual(['####   ', '#..#   ', '#..+   ', '#..#   ', '####   ']);
  });

  it('goes through an open door, a window and a gate, and over a table', () => {
    expect(seen(map('#####', '../..', '#####'), [[0, 1]])[1]).toBe('../..');
    expect(seen(map('#####', '..F..', '#####'), [[0, 1]])[1]).toBe('..F..');
    expect(seen(map('#####', '..G..', '#####'), [[0, 1]])[1]).toBe('..G..');
    expect(seen(map('#####', '..T..', '#####'), [[0, 1]])[1]).toBe('..T..');
  });

  it('goes through a closed door in which somebody stands', () => {
    const door = map('#####', '..+..', '#####');
    const guard: Pawn = { ...NEW_PAWN, id: 'g', creatureId: 'g', number: 1, x: 2, y: 1 };
    expect(seen(door, [[0, 1]])[1]).toBe('..+  ');
    expect(seen({ ...door, pawns: [guard] }, [[0, 1]])[1]).toBe('..+..');
  });

  it('stops as far as its torch lights, a diagonal counting for one', () => {
    const field = map(...Array<string>(9).fill('.........'));
    const lit = seen(field, [[0, 0]], 3);
    expect(lit.slice(0, 4)).toEqual(Array(4).fill('....     '));
    expect(lit[4]).toBe('         ');
    // A large creature carries it at its edge.
    expect(seen(field, [[0, 0, 2]], 3)[4]).toBe('.....    ');
  });

  it('shows its own cells, whatever their size, and nothing without anyone', () => {
    expect(seen(map('####', '#..#', '#..#', '####'), [[1, 1, 2]])[1]).toBe('#..#');
    expect(seen(map('...', '...'), [])).toEqual(['   ', '   ']);
  });

  it('is a third of a cell at least', () => {
    // Past the corner of the wall, only a sliver of the second cell of the third row can be seen.
    const corner = map('......', '.#####', '......', '......', '......');
    expect(seen(corner, [[0, 0]])).toEqual(['......', '.#####', '.     ', '..    ', '..    ']);
  });
});

describe('the dungeon', () => {
  const dungeon: Board = Object.values(MODELS).find(({ things }) =>
    things[9]?.startsWith('####+'),
  )!;
  const state: Setting = { ...dungeon, pawns: [], marks: [] };
  const open = {
    ...state,
    things: state.things.map((row, y) => (y === 9 ? `####/${row.slice(5)}` : row)),
  };
  const party: [number, number][] = [
    [3, 10],
    [5, 10],
    [5, 12],
    [6, 11],
  ];

  it('shows the guard room and nothing else while its door is closed', () => {
    const rows = seen(state, party);
    expect(rows.slice(0, 9).join('').trim()).toBe('');
    expect(rows.every((row) => row.slice(9).trim() === '')).toBe(true);
    expect(rows[9]!.slice(0, 5)).toBe('####+');
  });

  it('shows the corridor and what is behind the gates once somebody goes out', () => {
    const rows = seen(open, [[4, 7], ...party]);
    expect(rows[5]).toBe(state.things[5]);
    expect(rows[4]!.trim()).not.toBe('');
    expect(rows.slice(1, 4).join('').trim()).not.toBe('');
    // The room of the altar, behind its own gate, stays in the dark.
    expect(rows.every((row, y) => y < 10 || row.slice(16).trim() === '')).toBe(true);
  });
});
