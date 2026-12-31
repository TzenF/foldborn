import { type Board, type Cell, isInside } from '@rules/board';
import type { PlacedArea } from '@rules/effect-area';
import { CELL } from './areas';

/** Draws the line around some cells, wherever they stop; on a board, not along its border. */
export function edgeOf(cells: readonly Cell[], board?: Board): string {
  const inside = new Set(cells.map(({ x, y }) => `${x},${y}`));
  return [...inside]
    .map((key) => key.split(',').map(Number) as [number, number])
    .map(([x, y]) => {
      /** Draws a side of a cell when the cells stop there. */
      const side = (dx: number, dy: number, path: string) =>
        inside.has(`${x + dx},${y + dy}`) || (board && !isInside(board, { x: x + dx, y: y + dy }))
          ? ''
          : path;
      const [left, top] = [x * CELL, y * CELL];
      return (
        side(0, -1, `M${left} ${top}h${CELL}`) +
        side(0, 1, `M${left} ${top + CELL}h${CELL}`) +
        side(-1, 0, `M${left} ${top}v${CELL}`) +
        side(1, 0, `M${left + CELL} ${top}v${CELL}`)
      );
    })
    .join('');
}

/** Draws the true shape of an area, whatever the cells it touches. */
export function outlineOf({ shape, size, x, y, angle }: PlacedArea): string {
  if (shape === 'circle') {
    const radius = size * CELL;
    const half = `a${radius} ${radius} 0 0 1`;
    return `M${(x - size) * CELL} ${y * CELL}${half} ${2 * radius} 0${half} ${-2 * radius} 0Z`;
  }
  /** Finds a point from how far it is along the area, and how far beside it. */
  const at = (along: number, aside: number) =>
    [
      x + along * Math.cos(angle) - aside * Math.sin(angle),
      y + along * Math.sin(angle) + aside * Math.cos(angle),
    ]
      .map((side) => Math.round(side * CELL))
      .join(' ');
  if (shape === 'cone') return `M${at(0, 0)}L${at(size, -size / 2)}L${at(size, size / 2)}Z`;
  const [start, end, half] = shape === 'line' ? [0, size, 0.5] : [-size / 2, size / 2, size / 2];
  return `M${at(start, -half)}L${at(end, -half)}L${at(end, half)}L${at(start, half)}Z`;
}
