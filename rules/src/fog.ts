import { type Cell, heightOf, widthOf } from './board.ts';
import { type Fog, type MapState, type Pawn, type Setting, cellsUnder } from './map-state.ts';
import { sight } from './sight.ts';

/** How far a torch lights, in cells: 12 m. */
export const TORCH = 8;

/** How a cell is written once explored, and before. */
const EXPLORED = 'o';
const DARK = '.';

/** Tells which creatures uncover the map: the characters of the players. */
type IsHero = (creatureId: string) => boolean;

/** Tells whether the players know a cell; they know them all when nothing is hidden from them. */
export function isExplored({ fog }: Pick<MapState, 'fog'>, { x, y }: Cell): boolean {
  return !fog?.on || fog.seen[y]?.[x] === EXPLORED;
}

/** Tells whether the players know that a pawn is there: it does not hide, and at least one of its cells is explored. */
export function isNoticed(state: Pick<MapState, 'fog'>, pawn: Pawn): boolean {
  return !pawn.hidden && cellsUnder(pawn).some((cell) => isExplored(state, cell));
}

/** Lists the cells that the players have explored. */
export function exploredCells({ seen }: Fog): Cell[] {
  return seen.flatMap((row, y) =>
    [...row].flatMap((mark, x) => (mark === EXPLORED ? [{ x, y }] : [])),
  );
}

/** Lists the cells that the players do not know; none when nothing is hidden from them. */
export function darkCells({ fog }: Pick<MapState, 'fog'>): Cell[] {
  return fog?.on
    ? fog.seen.flatMap((row, y) =>
        [...row].flatMap((mark, x) => (mark === EXPLORED ? [] : [{ x, y }])),
      )
    : [];
}

/** Gives the same way of hiding a map to a copy, where nothing is explored yet. */
export function unexplored(fog: Fog | null): Fog | null {
  return fog?.on ? { ...fog, seen: fog.seen.map((row) => DARK.repeat(row.length)) } : null;
}

/** Finds what the heroes see. One who hides is not there yet. */
function seenNow(state: Setting, far: number | null, isHero: IsHero): boolean[][] {
  const eyes = state.pawns.filter(({ creatureId, hidden }) => !hidden && isHero(creatureId));
  return sight(state, eyes, far);
}

/** Marks some cells as explored, or dark again; returns the same rows when nothing changes. */
function marked(
  seen: readonly string[],
  isChosen: (cell: Cell) => boolean,
  mark = EXPLORED,
): readonly string[] {
  const rows = seen.map((row, y) =>
    [...row].map((before, x) => (isChosen({ x, y }) ? mark : before)).join(''),
  );
  return rows.every((row, y) => row === seen[y]) ? seen : rows;
}

/** Changes what is explored. */
function withSeen<S extends MapState>(state: S, seen: readonly string[]): S {
  if (!state.fog || seen === state.fog.seen) return state;
  return { ...state, fog: { ...state.fog, seen } };
}

/**
 * Hides from the players what they have not explored, or shows them everything again. What they see now is explored, and
 * what they had explored before still is.
 */
export function hideUnexplored<S extends MapState>(state: S, isHero: IsHero, on: boolean): S {
  const blank = { far: null, seen: Array(heightOf(state)).fill(DARK.repeat(widthOf(state))) };
  const fog: Fog = { ...(state.fog ?? blank), on };
  if (!on) return { ...state, fog };
  const now = seenNow(state, fog.far, isHero);
  return withSeen(
    { ...state, fog },
    marked(fog.seen, ({ x, y }) => now[y]![x]!),
  );
}

/** Says how far the heroes see, in cells; null without a limit. They discover at once what this shows them. */
export function lightUpTo<S extends MapState>(state: S, isHero: IsHero, far: number | null): S {
  if (!state.fog || state.fog.far === far) return state;
  return explore(state, { ...state, fog: { ...state.fog, far } }, isHero);
}

/**
 * Uncovers what an action just let the heroes see: a move, an open door. What they already saw before does not count, so
 * that a place hidden again by hand stays so until they come back to it.
 */
export function explore<S extends MapState>(before: MapState, after: S, isHero: IsHero): S {
  if (!before.fog?.on || !after.fog?.on || !isLookChanged(before, after, isHero)) return after;
  const was = seenNow(before, before.fog.far, isHero);
  const now = seenNow(after, after.fog.far, isHero);
  return withSeen(
    after,
    marked(after.fog.seen, ({ x, y }) => now[y]![x]! && !was[y]?.[x]),
  );
}

/** Tells whether anything that the sight depends on changed between two moments. */
function isLookChanged(before: MapState, after: MapState, isHero: IsHero): boolean {
  if (before.things !== after.things || before.ground !== after.ground) return true;
  if (before.fog?.far !== after.fog?.far) return true;
  /** Writes where everyone who counts stands: the heroes, and whoever holds a door open. */
  const places = ({ pawns }: MapState) =>
    pawns
      .map(({ creatureId, hidden, x, y, size }) => [!hidden && isHero(creatureId), x, y, size])
      .join(' ');
  return before.pawns !== after.pawns && places(before) !== places(after);
}

/** Shows some cells to the players by hand, or hides them again. */
export function uncover<S extends MapState>(state: S, cells: readonly Cell[], shown: boolean): S {
  if (!state.fog) return state;
  const chosen = new Set(cells.map(({ x, y }) => `${x},${y}`));
  /** Tells whether a cell is one of them. */
  const isChosen = ({ x, y }: Cell) => chosen.has(`${x},${y}`);
  return withSeen(state, marked(state.fog.seen, isChosen, shown ? EXPLORED : DARK));
}

/** Hides everything again, except what the heroes see from where they are. */
export function coverAll<S extends MapState>(state: S, isHero: IsHero): S {
  if (!state.fog) return state;
  const now = seenNow(state, state.fog.far, isHero);
  const hidden = marked(state.fog.seen, ({ x, y }) => !now[y]![x], DARK);
  return withSeen(
    state,
    marked(hidden, ({ x, y }) => now[y]![x]!),
  );
}

/** Lists the cells of the rectangle between two corners. */
export function rectangle(one: Cell, two: Cell): Cell[] {
  const [left, top] = [Math.min(one.x, two.x), Math.min(one.y, two.y)];
  const width = Math.abs(one.x - two.x) + 1;
  const height = Math.abs(one.y - two.y) + 1;
  return Array.from({ length: width * height }, (_, at) => ({
    x: left + (at % width),
    y: top + Math.floor(at / width),
  }));
}
