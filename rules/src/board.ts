import {
  type Effect,
  type Element,
  type Ground,
  NOTHING,
  type Thing,
  effectOf,
  groundOf,
  isFull,
  isGround,
  isOnPicture,
  symbolOf,
  thingOf,
} from './elements.ts';

/**
 * The board: two grids of the same size, the ground and what stands on it. Each is kept as one line of text per row,
 * easy to read in the database and in a test.
 */
export interface Board {
  readonly ground: readonly string[];
  readonly things: readonly string[];
}

/** What a stroke leaves behind: an element, or nothing on the ground that is there. */
export type Brush = Element | 'nothing';

export interface Cell {
  readonly x: number;
  readonly y: number;
}

export const MIN_SIDE = 4;
export const MAX_SIDE = 40;

/** Returns how many cells wide a board is. */
export function widthOf(board: Board): number {
  return board.ground[0]?.length ?? 0;
}

/** Returns how many cells high a board is. */
export function heightOf(board: Board): number {
  return board.ground.length;
}

/** Tells whether a number can be the width or the height of a board. */
export function isSide(value: number): boolean {
  return Number.isInteger(value) && value >= MIN_SIDE && value <= MAX_SIDE;
}

/** Tells whether two grids form a complete board made of known elements. */
export function isBoard(board: Board): boolean {
  const width = widthOf(board);
  /** Tells whether a grid has the size of the board and only characters that mean something. */
  const fits = (rows: readonly string[], isKnown: (symbol: string) => boolean) =>
    rows.length === heightOf(board) &&
    rows.every((row) => row.length === width && [...row].every(isKnown));
  return (
    isSide(width) &&
    isSide(heightOf(board)) &&
    fits(board.ground, (symbol) => groundOf(symbol) !== undefined) &&
    fits(board.things, (symbol) => symbol === NOTHING || thingOf(symbol) !== undefined)
  );
}

/** Tells whether a board only makes sense on the picture of the game master. */
export function needsPicture(board: Board): boolean {
  const known = [...board.ground.map(eachOf(groundOf)), ...board.things.map(eachOf(thingOf))];
  return known.flat().some((element) => element !== undefined && isOnPicture(element));
}

/** Reads a row of a grid, one character after the other. */
function eachOf(read: (symbol: string) => Element | undefined) {
  return (row: string) => [...row].map(read);
}

/** Creates a board covered with one ground, and nothing on it. */
export function createBoard(width: number, height: number, ground: Ground): Board {
  if (!isSide(width) || !isSide(height)) {
    throw new RangeError(`A board side goes from ${MIN_SIDE} to ${MAX_SIDE} cells`);
  }
  return {
    ground: Array.from({ length: height }, () => symbolOf(ground).repeat(width)),
    things: Array.from({ length: height }, () => NOTHING.repeat(width)),
  };
}

/** Tells whether a cell is on the board. */
export function isInside(board: Board, { x, y }: Cell): boolean {
  return x >= 0 && y >= 0 && x < widthOf(board) && y < heightOf(board);
}

/** Returns the ground of a cell, or nothing outside the board. */
export function groundAt(board: Board, { x, y }: Cell): Ground | undefined {
  return groundOf(board.ground[y]?.[x]);
}

/** Returns what stands on a cell, if anything does. */
export function thingAt(board: Board, { x, y }: Cell): Thing | undefined {
  return thingOf(board.things[y]?.[x]);
}

/** Tells what happens to a creature on a cell; outside the board, it is blocked. */
export function effectAt(board: Board, cell: Cell): Effect {
  const ground = groundAt(board, cell);
  if (!ground) return 'block';
  const thing = thingAt(board, cell);
  // A bridge, a door or a wall decides alone. A chair in the water does not dry it.
  if (thing && (isFull(thing) || effectOf(thing) === 'block')) return effectOf(thing);
  if (effectOf(ground) !== 'walk' || !thing) return effectOf(ground);
  return effectOf(thing);
}

/** Tells whether an element keeps every creature out. */
export function isBlocking(brush: Brush): boolean {
  return brush !== 'nothing' && effectOf(brush) === 'block';
}

/** Covers some cells with an element, or clears them; returns the same board when nothing changes. */
export function paint(board: Board, cells: readonly Cell[], brush: Brush): Board {
  let { ground, things } = board;
  for (const cell of cells) {
    if (!isInside(board, cell)) continue;
    if (brush === 'nothing') things = put(things, cell, NOTHING);
    else if (!isGround(brush)) things = put(things, cell, symbolOf(brush));
    else {
      ground = put(ground, cell, symbolOf(brush));
      // Under a wall the new ground would not be seen; under a table it is. The picture comes back alone.
      const thing = thingAt(board, cell);
      if (thing && (isFull(thing) || brush === 'picture')) things = put(things, cell, NOTHING);
    }
  }
  return ground === board.ground && things === board.things ? board : { ground, things };
}

/** Changes the size of a board: what remains inside is kept, what is added is this ground. */
export function resize(board: Board, width: number, height: number, ground: Ground): Board {
  if (width === widthOf(board) && height === heightOf(board)) return board;
  const blank = createBoard(width, height, ground);
  /** Lays a grid over a blank one, and cuts what goes beyond. */
  const lay = (rows: readonly string[], empty: readonly string[]) =>
    empty.map((row, y) => ((rows[y] ?? '') + row.slice(rows[y]?.length ?? 0)).slice(0, width));
  return { ground: lay(board.ground, blank.ground), things: lay(board.things, blank.things) };
}

/** Lists the cells from one cell to another, so that a fast stroke leaves no hole. */
export function line(from: Cell, to: Cell): Cell[] {
  const steps = Math.max(Math.abs(to.x - from.x), Math.abs(to.y - from.y));
  return Array.from({ length: steps + 1 }, (_, step) => {
    const part = steps ? step / steps : 0;
    return {
      x: Math.round(from.x + (to.x - from.x) * part),
      y: Math.round(from.y + (to.y - from.y) * part),
    };
  });
}

/** Writes a character in a grid; returns the same grid when it is already there. */
function put(rows: readonly string[], { x, y }: Cell, symbol: string): readonly string[] {
  if (rows[y]![x] === symbol) return rows;
  return rows.map((row, at) => (at === y ? row.slice(0, x) + symbol + row.slice(x + 1) : row));
}
