import { type Board, type Cell, MAX_SIDE, effectAt, heightOf, thingAt, widthOf } from './board.ts';
import { isFull } from './elements.ts';
import { type Pawn, type Setting, type Spot, cellsUnder, covers, isOut } from './map-state.ts';
import { LENGTH, speedOf } from './moves.ts';

/** The shapes a spell, a breath or an explosion takes on the map. */
export const SHAPES = ['circle', 'cone', 'line', 'square'] as const;
export type Shape = (typeof SHAPES)[number];

/** A shape and its size in cells: the radius of a circle, the length of a cone or a line, the side of a square. */
export interface Area {
  readonly shape: Shape;
  readonly size: number;
}

/** An area on the map, in cells and parts of cells: where it starts, or its middle, and which way it goes. */
export interface PlacedArea extends Area, Cell {
  readonly angle: number;
}

/** Two numbers closer than this are the same: angles are never exact. */
const NEAR = 1e-9;

/**
 * Lays an area on the map. A circle and a square follow what is aimed at, from corner to corner of the cells; a cone and
 * a line leave the edge of the creature towards it.
 */
export function layArea({ shape, size }: Area, from: Spot, to: Cell): PlacedArea {
  if (shape === 'circle')
    return { shape, size, x: Math.round(to.x), y: Math.round(to.y), angle: 0 };
  if (shape === 'square') {
    /** Finds the middle of the side that keeps the square on the lines of the grid. */
    const middle = (at: number) => Math.round(at - size / 2) + size / 2;
    return { shape, size, x: middle(to.x), y: middle(to.y), angle: 0 };
  }
  // A large creature aims from the closest of its cells.
  const { size: width = 1 } = from;
  /** Finds the middle of that cell along one axis. */
  const closest = (start: number, aimed: number) =>
    Math.min(Math.max(Math.floor(aimed), start), start + width - 1) + 0.5;
  const [x, y] = [closest(from.x, to.x), closest(from.y, to.y)];
  const angle = Math.atan2(to.y - y, to.x - x);
  const [right, down] = [Math.cos(angle), Math.sin(angle)];
  const edge = 0.5 / Math.max(Math.abs(right), Math.abs(down));
  return { shape, size, x: x + right * edge, y: y + down * edge, angle };
}

/** Tells whether a point is inside an area, its edge included. */
function holds({ shape, size, x, y, angle }: PlacedArea, point: Cell): boolean {
  const [dx, dy] = [point.x - x, point.y - y];
  if (shape === 'circle') return Math.hypot(dx, dy) <= size + NEAR;
  if (shape === 'square') return Math.max(Math.abs(dx), Math.abs(dy)) <= size / 2 + NEAR;
  const along = dx * Math.cos(angle) + dy * Math.sin(angle);
  const aside = Math.abs(dy * Math.cos(angle) - dx * Math.sin(angle));
  // At its end, a cone is as wide as it is long.
  const half = shape === 'cone' ? along / 2 : 0.5;
  return along > NEAR && along <= size + NEAR && aside <= half + NEAR;
}

/** Tells whether a cell stops an area: a wall, a window, a closed door that nobody stands in. */
function isWall(state: Setting, cell: Cell): boolean {
  const thing = thingAt(state, cell);
  if (!thing || !isFull(thing)) return false;
  const effect = effectAt(state, cell);
  if (effect === 'open') return !state.pawns.some((pawn) => covers(pawn, cell));
  return effect === 'block';
}

/** Tells whether no wall stands between two points, following the straight line from cell to cell. */
function isReached(state: Setting, from: Cell, to: Cell): boolean {
  const [dx, dy] = [to.x - from.x, to.y - from.y];
  /** Lists when the line leaves a column, or a row, for the next one. */
  const cuts = (start: number, by: number) => {
    const first = Math.floor(Math.min(start, start + by)) + 1;
    const count = Math.max(Math.ceil(Math.max(start, start + by)) - first, 0);
    return Array.from({ length: count }, (_, at) => (first + at - start) / by);
  };
  /** Finds the cell where the line is at some moment, or beside it. */
  const cellAt = (when: number, right = 0, down = 0) => ({
    x: Math.floor(from.x + dx * when + right),
    y: Math.floor(from.y + dy * when + down),
  });
  const moments = [0, ...[...cuts(from.x, dx), ...cuts(from.y, dy)].sort((a, b) => a - b), 1];
  return moments.slice(1).every((moment, at) => {
    const before = moments[at]!;
    if (moment - before > NEAR) return !isWall(state, cellAt((moment + before) / 2));
    // Through the very corner of a cell: two walls that touch there leave no way.
    const [right, down] = [Math.sign(dx) / 4, Math.sign(dy) / 4];
    return (
      !isWall(state, cellAt(moment, right, -down)) || !isWall(state, cellAt(moment, -right, down))
    );
  });
}

/** Lists the cells of a map whose middle is in an area, and that no wall protects. Who aims is not in its own cone. */
export function cellsIn(state: Setting, area: PlacedArea, from: Spot): Cell[] {
  const isOwn = area.shape === 'cone' || area.shape === 'line';
  return allCells(state).filter((cell) => {
    const middle = { x: cell.x + 0.5, y: cell.y + 0.5 };
    return (
      holds(area, middle) &&
      !(isOwn && covers(from, cell)) &&
      !isWall(state, cell) &&
      isReached(state, area, middle)
    );
  });
}

/** Lists every cell of a map, row by row. */
function allCells(board: Board): Cell[] {
  const width = widthOf(board);
  return Array.from({ length: width * heightOf(board) }, (_, at) => ({
    x: at % width,
    y: Math.floor(at / width),
  }));
}

/** Lists the pawns that some cells touch, even by one of theirs; the defeated are left alone. */
export function pawnsOn({ pawns }: Setting, cells: readonly Cell[]): Pawn[] {
  const touched = new Set(cells.map(({ x, y }) => `${x},${y}`));
  return pawns.filter(
    (pawn) => !isOut(pawn) && cellsUnder(pawn).some(({ x, y }) => touched.has(`${x},${y}`)),
  );
}

/** How each shape is written in a spell or an attack, in both languages. What comes before must not be a limit. */
const WRITTEN: readonly (readonly [shape: Shape, words: RegExp])[] = [
  ['cone', new RegExp(`\\bc[oô]ne\\b[^.:;\\n]{0,25}?${LENGTH}|${LENGTH}[- ]cone\\b`, 'iu')],
  [
    'circle',
    new RegExp(
      `\\brayon (?:de )?${LENGTH}|\\bradius of ${LENGTH}|${LENGTH}(?:[- ]| de )(?:rayon|radius)\\b|` +
        `à ${LENGTH} ou moins de ce point`,
      'iu',
    ),
  ],
  [
    'line',
    new RegExp(
      `\\bligne (?:droite )?(?:de )?${LENGTH}|\\bline ${LENGTH}|${LENGTH}(?:[- ]long)?(?:, 5[- ]foot[- ]wide)? line\\b`,
      'iu',
    ),
  ],
  [
    'square',
    new RegExp(`\\b(?:cube|carré) (?:de )?${LENGTH}|${LENGTH}[- ](?:cube|square)\\b`, 'iu'),
  ],
];
/** What makes a size a limit, a light or a wide line instead of an area. */
const NOT_BEFORE = /(?:no larger than an?|up to an?|(?:bright|dim) light in an?)\s*$/iu;
const NOT_AFTER = /^\s*(?:de côté )?au plus|^[^.;\n]{0,15}? et (?!1,50? m)[\d,]+ m de large/iu;

/** Finds in a text the area of a spell or of an attack: the first one written there, as large as a map at most. */
export function areaIn(text: string): Area | null {
  const found = WRITTEN.flatMap(([shape, words]) => {
    const match = words.exec(text);
    if (!match) return [];
    const end = match.index + match[0].length;
    const isArea = !NOT_BEFORE.test(text.slice(0, match.index)) && !NOT_AFTER.test(text.slice(end));
    const size = Math.min(speedOf(match[0]) ?? 0, MAX_SIDE);
    return isArea && size > 0 ? [{ shape, size, at: match.index }] : [];
  }).sort((one, two) => one.at - two.at)[0];
  return found ? { shape: found.shape, size: found.size } : null;
}
