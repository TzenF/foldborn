import { describe, expect, it } from 'vitest';
import { type Cell, effectAt, heightOf, isBoard, widthOf } from '../src/board.ts';
import { MODELS, MODEL_KEYS } from '../src/models.ts';
import { MAP_PLACE_NAMES, placeOf } from '../src/places.ts';
import { WORLDS } from '../src/worlds.ts';

describe('the maps ready to use', () => {
  it('are three for a castle, a cave and a mountain, and one for every other place', () => {
    const counts = MAP_PLACE_NAMES.map((place) => [
      place,
      MODEL_KEYS.filter((key) => MODELS[key].place === place).length,
    ]);
    const large = ['castle', 'cave', 'mountain'];
    expect(counts).toEqual(MAP_PLACE_NAMES.map((place) => [place, large.includes(place) ? 3 : 1]));
  });

  it.each(MODEL_KEYS)('%s: every free cell can be reached on foot', (key) => {
    const board = MODELS[key];
    expect(isBoard(board)).toBe(true);
    const free = new Set<string>();
    for (let y = 0; y < heightOf(board); y += 1)
      for (let x = 0; x < widthOf(board); x += 1)
        if (!['block', 'fall'].includes(effectAt(board, { x, y }))) free.add(`${x},${y}`);
    const [start] = free;
    const next: Cell[] = [toCell(start!)];
    free.delete(start!);
    while (next.length) {
      const { x, y } = next.pop()!;
      for (const cell of [`${x + 1},${y}`, `${x - 1},${y}`, `${x},${y + 1}`, `${x},${y - 1}`])
        if (free.delete(cell)) next.push(toCell(cell));
    }
    expect([...free]).toEqual([]);
  });
});

describe('the place of a campaign', () => {
  it('is known for every landscape', () => {
    for (const world of WORLDS) expect(MAP_PLACE_NAMES).toContain(placeOf(world));
  });

  it('follows what is built, then the land', () => {
    expect(placeOf('sea')).toBe('sea');
    expect(placeOf('plain-town-night')).toBe('village');
    expect(placeOf('swamp-none-night')).toBe('swamp');
  });
});

/** Reads a cell written "x,y". */
function toCell(text: string): Cell {
  const [x, y] = text.split(',').map(Number) as [number, number];
  return { x, y };
}
