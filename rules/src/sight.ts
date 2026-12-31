import { type Cell, heightOf, thingAt, widthOf } from './board.ts';
import { isEdge, isOpaque } from './elements.ts';
import { type Setting, type Spot, covers } from './map-state.ts';
import { distance } from './moves.ts';

/** Two numbers closer than this are the same. */
const NEAR = 1e-9;

/**
 * Tells whether nothing stops a straight line between two points, following it from cell to cell. Through the very corner
 * of a cell, two walls that touch there leave no way.
 */
export function isClear(from: Cell, to: Cell, stops: (x: number, y: number) => boolean): boolean {
  const [dx, dy] = [to.x - from.x, to.y - from.y];
  const [right, down] = [Math.sign(dx), Math.sign(dy)];
  /** Tells whether the line is stopped where it is at some moment, or beside it. */
  const isStopped = (when: number, aside = 0, below = 0) =>
    stops(Math.floor(from.x + dx * when + aside), Math.floor(from.y + dy * when + below));
  // The next column and the next row that the line enters.
  let column = right > 0 ? Math.floor(from.x) + 1 : Math.ceil(from.x) - 1;
  let row = down > 0 ? Math.floor(from.y) + 1 : Math.ceil(from.y) - 1;
  for (let before = 0; ;) {
    const across = (to.x - column) * right > 0 ? (column - from.x) / dx : Infinity;
    const along = (to.y - row) * down > 0 ? (row - from.y) / dy : Infinity;
    const moment = Math.min(across, along, 1);
    if (moment - before > NEAR) {
      if (isStopped((moment + before) / 2)) return false;
    } else if (isStopped(moment, right / 4, -down / 4) && isStopped(moment, -right / 4, down / 4)) {
      return false;
    }
    if (across === Infinity && along === Infinity) return true;
    if (across <= along) column += right;
    else row += down;
    before = moment;
  }
}

/** How far from the middle of a cell the points looked at are, and how many of the nine must be in sight: a third. */
const ASIDE = [-0.35, 0, 0.35];
const POINTS = ASIDE.flatMap((x) => ASIDE.map((y) => ({ x: 0.5 + x, y: 0.5 + y })));
const ENOUGH = 3;

/**
 * Tells which cells some creatures see, row by row: those a straight line reaches from the middle of one of them, up to
 * their limit, then the walls and the doors around these cells.
 */
export function sight(state: Setting, eyes: readonly Spot[], far: number | null): boolean[][] {
  const [width, height] = [widthOf(state), heightOf(state)];
  /** Fills a grid. */
  const grid = (fill: (cell: Cell) => boolean) =>
    Array.from({ length: height }, (_, y) =>
      Array.from({ length: width }, (__, x) => fill({ x, y })),
    );
  // A closed door in which somebody stands is not closed.
  const walls = grid((cell) => {
    const thing = thingAt(state, cell);
    if (!thing || !isOpaque(thing)) return false;
    return !state.pawns.some((pawn) => covers(pawn, cell));
  });
  /** Tells whether a cell stops the eyes. */
  const stops = (x: number, y: number) => walls[y]?.[x] ?? true;
  /** Tells whether a creature sees enough of a cell. */
  const isSeen = (eye: Spot, cell: Cell) => {
    if (covers(eye, cell)) return true;
    if (far !== null && distance(eye, cell) > far) return false;
    const { size = 1 } = eye;
    const middle = { x: eye.x + size / 2, y: eye.y + size / 2 };
    let clear = 0;
    for (const [at, point] of POINTS.entries()) {
      if (isClear(middle, { x: cell.x + point.x, y: cell.y + point.y }, stops)) clear += 1;
      if (clear === ENOUGH) return true;
      if (clear + POINTS.length - at - 1 < ENOUGH) return false;
    }
    return false;
  };
  const seen = grid((cell) => !stops(cell.x, cell.y) && eyes.some((eye) => isSeen(eye, cell)));
  return grid((cell) => {
    if (seen[cell.y]![cell.x]) return true;
    const thing = thingAt(state, cell);
    return (
      !!thing &&
      isEdge(thing) &&
      [-1, 0, 1].some((down) => [-1, 0, 1].some((right) => seen[cell.y + down]?.[cell.x + right]))
    );
  });
}
