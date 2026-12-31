import { type Board, type Cell, groundAt, thingAt } from '@rules/board';
import type { Element } from '@rules/elements';
import { DRAWINGS, type Layer } from './drawings';

/** Side of a cell in the units of the drawing. */
export const CELL = 100;

/** All the cells of a map that share one drawing. */
export interface Area {
  readonly key: string;
  readonly layers: readonly Layer[];
  readonly d: string;
}

/** Gathers the cells by drawing, the grounds first, so that a big map stays as light as a small one. */
export function areasOf(board: Board): Area[] {
  const cells = board.ground.flatMap((row, y) => [...row].map((_, x) => ({ x, y })));
  return [groundAt, thingAt].flatMap((at) => {
    const areas = new Map<string, { layers: readonly Layer[]; d: string }>();
    for (const { x, y } of cells) {
      const element: Element | undefined = at(board, { x, y });
      // What the players have not explored is no element, and the picture draws itself.
      if (!element || element === 'picture') continue;
      const drawings = DRAWINGS[element];
      // Always the same drawing for the same cell, or the ground would flicker while drawing.
      const turn = ((x * 73 + y * 151 + x * y * 37) >> 2) % drawings.length;
      const key = `${element}${turn}`;
      const area = areas.get(key) ?? { layers: drawings[turn]!, d: '' };
      area.d += coverOf([{ x, y }]);
      areas.set(key, area);
    }
    return [...areas].map(([key, area]) => ({ key, ...area }));
  });
}

/** Covers some cells with one shape. */
export function coverOf(cells: readonly Cell[]): string {
  return cells.map(({ x, y }) => `M${x * CELL} ${y * CELL}h${CELL}v${CELL}h-${CELL}z`).join('');
}
