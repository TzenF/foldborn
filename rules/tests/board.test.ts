import { describe, expect, it } from 'vitest';
import {
  createBoard,
  effectAt,
  groundAt,
  isBoard,
  line,
  paint,
  resize,
  thingAt,
} from '../src/board.ts';
import { MAP_PLACES } from '../src/places.ts';

const HERE = { x: 1, y: 1 };
const HALL = createBoard(4, 4, 'flagstone');

describe('board', () => {
  it.each(Object.entries(MAP_PLACES))(
    'an empty %s has one ground, and nothing on it',
    (_, place) => {
      const board = createBoard(7, 5, place.ground);
      expect(isBoard(board)).toBe(true);
      expect(board.ground).toHaveLength(5);
      expect(new Set(board.ground.join('')).size).toBe(1);
      expect(new Set(board.things)).toEqual(new Set(['.......']));
    },
  );

  it.each([
    [3, 10],
    [10, 41],
    [4.5, 10],
  ])('refuses %s by %s cells', (width, height) => {
    expect(() => createBoard(width, height, 'grass')).toThrow(RangeError);
  });

  it('paints cells and ignores those outside', () => {
    const board = paint(
      HALL,
      [
        { x: 1, y: 0 },
        { x: 9, y: 9 },
      ],
      'stoneWall',
    );
    expect(board.things).toEqual(['.#..', '....', '....', '....']);
    expect(thingAt(board, { x: 1, y: 0 })).toBe('stoneWall');
    expect(groundAt(board, { x: 9, y: 9 })).toBeUndefined();
  });

  it('keeps the carpet under a table that comes and goes', () => {
    const carpet = paint(HALL, [HERE], 'carpet');
    const table = paint(carpet, [HERE], 'table');
    expect(groundAt(table, HERE)).toBe('carpet');
    expect(paint(table, [HERE], 'nothing')).toEqual(carpet);
  });

  it('slips a ground under a table, but puts it in place of a wall', () => {
    const table = paint(paint(HALL, [HERE], 'table'), [HERE], 'carpet');
    expect([groundAt(table, HERE), thingAt(table, HERE)]).toEqual(['carpet', 'table']);
    const wall = paint(paint(HALL, [HERE], 'stoneWall'), [HERE], 'carpet');
    expect([groundAt(wall, HERE), thingAt(wall, HERE)]).toEqual(['carpet', undefined]);
  });

  it('knows what a cell does: a bridge saves from lava, a chair does not', () => {
    const lava = paint(HALL, [HERE], 'lava');
    expect(effectAt(lava, HERE)).toBe('fall');
    expect(effectAt(paint(lava, [HERE], 'chair'), HERE)).toBe('fall');
    expect(effectAt(paint(lava, [HERE], 'bridge'), HERE)).toBe('walk');
    expect(effectAt(paint(HALL, [HERE], 'gate'), HERE)).toBe('open');
    expect(effectAt(paint(HALL, [HERE], 'tallGrass'), HERE)).toBe('slow');
    expect(effectAt(paint(HALL, [HERE], 'column'), HERE)).toBe('block');
    expect(effectAt(HALL, { x: 4, y: 0 })).toBe('block');
  });

  it('returns the same board when nothing changes', () => {
    expect(paint(HALL, [HERE], 'flagstone')).toBe(HALL);
    expect(paint(HALL, [HERE], 'nothing')).toBe(HALL);
    expect(resize(HALL, 4, 4, 'grass')).toBe(HALL);
  });

  it('keeps what remains inside when its size changes, and adds its own ground', () => {
    const board = paint(HALL, [{ x: 3, y: 3 }], 'rock');
    const larger = resize(board, 5, 5, 'grass');
    expect(larger.ground).toEqual(['ddddh', 'ddddh', 'ddddh', 'ddddh', 'hhhhh']);
    expect(larger.things).toEqual(['.....', '.....', '.....', '...o.', '.....']);
    expect(resize(larger, 4, 4, 'grass')).toEqual(board);
  });

  it('joins two cells without a hole', () => {
    expect(line({ x: 0, y: 0 }, { x: 3, y: 1 })).toHaveLength(4);
    expect(line({ x: 2, y: 2 }, { x: 2, y: 2 })).toEqual([{ x: 2, y: 2 }]);
    expect(line({ x: 3, y: 0 }, { x: 0, y: 0 }).map(({ x }) => x)).toEqual([3, 2, 1, 0]);
  });

  it.each([
    ['an uneven row', { ...HALL, things: ['....', '...', '....', '....'] }],
    ['an unknown thing', { ...HALL, things: ['....', '.?..', '....', '....'] }],
    ['a hole in the ground', { ...HALL, ground: ['dddd', 'd.dd', 'dddd', 'dddd'] }],
    ['a missing row', { ...HALL, things: HALL.things.slice(1) }],
    ['nothing', { ground: [], things: [] }],
  ])('recognises %s as invalid', (_, board) => {
    expect(isBoard(board)).toBe(false);
  });
});
