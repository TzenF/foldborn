import {
  type Board,
  type Brush,
  type Cell,
  effectAt,
  heightOf,
  isBlocking,
  isBoard,
  isInside,
  paint,
  resize,
  widthOf,
} from './board.ts';
import type { Ground } from './elements.ts';

/** Something that happens to a creature, for some rounds or until the game master says so. */
export interface Condition {
  readonly name: string;
  readonly rounds: number | null;
}

/** One creature standing on a map; its number tells apart the creatures of a group. */
export interface Pawn extends Cell {
  readonly id: string;
  readonly creatureId: string;
  readonly number: number;
  /** How many cells it takes on each side; `x` and `y` are its top left one. */
  readonly size: number;
  /** The players do not know it is there. */
  readonly hidden: boolean;
  /** Its hit points, or null as long as it is unhurt. Those of a player are on the sheet, and nowhere else. */
  readonly hp: number | null;
  readonly states: readonly Condition[];
  /** What the players read about it, when the game master wrote it. */
  readonly word: string;
  /** The spell it keeps going by concentrating, or nothing. */
  readonly spell: string;
  /** The blows taken since, each of which still asks for a roll to keep that spell. */
  readonly blows: readonly number[];
  /** How many spell slots it spent, from level 1 up; none at first. Those of a player are on the sheet, and nowhere else. */
  readonly spent: readonly number[];
}

/** A trap or a note that only the game master sees. */
export interface Mark extends Cell {
  readonly id: string;
  readonly kind: 'trap' | 'note';
  readonly text: string;
  /** The players found this trap. They see where it is, never the text. */
  readonly shown: boolean;
}

/** The turn of a pawn. */
export interface Turn {
  readonly pawnId: string;
  readonly initiative: number;
  /** How many cells it can cross, when the sheet does not say or the game master decides otherwise. */
  readonly cells: number | null;
  /** The cells that the game master leaves it although a state holds it; null when it stays where it is. */
  readonly freed: number | null;
}

/** Everything on a map except the fight itself. */
export interface Setting extends Board {
  readonly pawns: readonly Pawn[];
  readonly marks: readonly Mark[];
}

export interface Fight {
  readonly round: number;
  /** The pawn whose turn it is. */
  readonly active: string;
  /** Who plays, in this order. */
  readonly order: readonly Turn[];
  /** How many cells the active pawn has crossed since its turn began. */
  readonly moved: number;
  /** Shows the whole map instead of the part where the pawns are. */
  readonly whole: boolean;
  /** The map as it was before the fight, to put it back. */
  readonly before: Setting;
  /** The cells of the spell, the breath or the explosion that everyone looks at; none most of the time. */
  readonly area?: readonly Cell[];
}

/** What hides from the players the part of the map that they have not explored. */
export interface Fog {
  /** False when they see everything again; what they had explored is kept for the next time. */
  readonly on: boolean;
  /** How many cells far their characters see; null without a limit. */
  readonly far: number | null;
  /** One line of text per row of the map: `o` for a cell they have explored, `.` for one they have not. */
  readonly seen: readonly string[];
}

/** What changes on a map while it is drawn or played. */
export interface MapState extends Setting {
  readonly fight: Fight | null;
  /** Null as long as nothing was ever hidden. */
  readonly fog: Fog | null;
}

export const MAX_SIZE = 4;
export const MAX_STATES = 20;
/** How many blows can wait for their roll. */
export const MAX_BLOWS = 20;
export const MAX_ROUNDS = 99;
export const MAX_NUMBER = 999;
/** How many creatures one click can place. */
export const MAX_GROUP = 20;

/** What a pawn has when it arrives. */
export const NEW_PAWN = {
  size: 1,
  hidden: false,
  hp: null,
  states: [],
  word: '',
  spell: '',
  blows: [],
  spent: [],
} as const;

export interface NewPawn extends Partial<Pick<Pawn, 'size' | 'hidden'>> {
  readonly id: string;
  readonly creatureId: string;
  /** A player's character stands on a map only once: placing it again moves it. */
  readonly unique: boolean;
}

/** A place on a map, as large as what stands there. */
export type Spot = Cell & { readonly size?: number };

/** Lists the cells a creature takes. */
export function cellsUnder({ x, y, size = 1 }: Spot): Cell[] {
  return Array.from({ length: size * size }, (_, at) => ({
    x: x + (at % size),
    y: y + Math.floor(at / size),
  }));
}

/** Tells whether a pawn covers a cell. */
export function covers(pawn: Spot, { x, y }: Cell): boolean {
  const { size = 1 } = pawn;
  return x >= pawn.x && y >= pawn.y && x < pawn.x + size && y < pawn.y + size;
}

/** Tells whether a creature is defeated: anyone can stand where it lies. A player never is, only down. */
export function isOut(pawn: Pick<Pawn, 'hp'>): boolean {
  return pawn.hp === 0;
}

/** Finds the pawn that stands on a cell, else the one that lies there. */
export function pawnAt(state: Setting, cell: Cell): Pawn | undefined {
  const here = state.pawns.filter((pawn) => covers(pawn, cell));
  return here.find((pawn) => !isOut(pawn)) ?? here[0];
}

/** Tells whether the scenery leaves room for a creature. */
export function hasRoom(board: Board, spot: Spot): boolean {
  return cellsUnder(spot).every((cell) => effectAt(board, cell) !== 'block');
}

/** Tells whether a creature could stand somewhere: on the board, not blocked, not taken by another pawn. */
export function canStand(state: Setting, spot: Spot, pawnId?: string): boolean {
  if (!hasRoom(state, spot)) return false;
  const cells = cellsUnder(spot);
  return state.pawns.every(
    (other) => other.id === pawnId || isOut(other) || !cells.some((cell) => covers(other, cell)),
  );
}

/** Replaces one pawn. */
export function changePawn<S extends Setting>(state: S, id: string, part: Partial<Pawn>): S {
  return {
    ...state,
    pawns: state.pawns.map((pawn) => (pawn.id === id ? { ...pawn, ...part } : pawn)),
  };
}

/** Moves a pawn; returns the same state when it cannot stand there. */
export function movePawn<S extends Setting>(state: S, pawnId: string, { x, y }: Cell): S {
  const pawn = state.pawns.find(({ id }) => id === pawnId);
  if (!pawn || (pawn.x === x && pawn.y === y)) return state;
  return canStand(state, { x, y, size: pawn.size }, pawnId)
    ? changePawn(state, pawnId, { x, y })
    : state;
}

/** Puts a creature on the map with the first free number of its group. */
export function placePawn(state: MapState, wanted: NewPawn, { x, y }: Cell): MapState {
  const { id, creatureId, unique, size = 1, hidden = false } = wanted;
  const group = state.pawns.filter((pawn) => pawn.creatureId === creatureId);
  if (unique && group[0]) return movePawn(state, group[0].id, { x, y });
  if (!canStand(state, { x, y, size })) return state;
  const taken = new Set(group.map((pawn) => pawn.number));
  let number = 1;
  while (taken.has(number)) number += 1;
  const pawn = { ...NEW_PAWN, id, creatureId, number, x, y, size, hidden };
  return { ...state, pawns: [...state.pawns, pawn] };
}

/** Puts several creatures around a cell, on the same side of the walls; those without room stay out. */
export function placeGroup(
  state: MapState,
  group: Omit<NewPawn, 'id' | 'unique'>,
  ids: readonly string[],
  cell: Cell,
): MapState {
  let placed = state;
  const waiting = [...ids];
  for (const { x, y } of around(state, cell)) {
    const id = waiting[0];
    if (id === undefined) break;
    const next = placePawn(placed, { ...group, id, unique: false }, { x, y });
    if (next !== placed) waiting.shift();
    placed = next;
  }
  return placed;
}

/** Puts different creatures around a cell, each on its own; those already on the map, or without room, do not move. */
export function placeParty(state: MapState, party: readonly NewPawn[], cell: Cell): MapState {
  const spots = around(state, cell);
  return party.reduce((placed, one) => {
    if (placed.pawns.some(({ creatureId }) => creatureId === one.creatureId)) return placed;
    const { size = 1 } = one;
    const spot = spots.find(({ x, y }) => canStand(placed, { x, y, size }));
    return spot ? placePawn(placed, one, spot) : placed;
  }, state);
}

/** Lists the cells one can walk to from a cell, the closest first. */
export function around(board: Board, start: Cell): Cell[] {
  if (effectAt(board, start) === 'block') return [];
  const cells = [start];
  const seen = new Set([`${start.x},${start.y}`]);
  // A list that grows while it is read: each cell adds its neighbours after those already there.
  for (const { x, y } of cells) {
    for (const [dx, dy] of [
      [1, 0],
      [0, 1],
      [-1, 0],
      [0, -1],
    ] as const) {
      const next = { x: x + dx, y: y + dy };
      const key = `${next.x},${next.y}`;
      if (seen.has(key) || !['walk', 'slow'].includes(effectAt(board, next))) continue;
      seen.add(key);
      cells.push(next);
    }
  }
  return cells;
}

/** Gives each pawn the size its sheet now says, as long as there is room for it where it stands. */
export function withSizes<S extends Setting>(state: S, sizeOf: (creatureId: string) => number): S {
  return state.pawns.reduce((sized, pawn) => {
    const size = sizeOf(pawn.creatureId);
    if (size === pawn.size) return sized;
    // It may grow upwards or to the left, but it keeps the cell where it was.
    const spot = cellsUnder({ x: pawn.x - size + 1, y: pawn.y - size + 1, size })
      .reverse()
      .find((cell) => canStand(sized, { ...cell, size }, pawn.id));
    return spot ? changePawn(sized, pawn.id, { ...spot, size }) : sized;
  }, state);
}

/** Takes a pawn off the map; the creature stays in the campaign. */
export function removePawn<S extends MapState>(state: S, pawnId: string): S {
  const pawns = state.pawns.filter(({ id }) => id !== pawnId);
  return pawns.length === state.pawns.length ? state : tidyFight({ ...state, pawns });
}

/** Takes away the turns of the pawns that left the map. The next one plays if the active one did. */
export function tidyFight<S extends MapState>(state: S): S {
  const { fight } = state;
  if (!fight) return state;
  const present = new Set(state.pawns.map(({ id }) => id));
  const order = fight.order.filter(({ pawnId }) => present.has(pawnId));
  if (order.length === fight.order.length) return state;
  if (!order.length) return { ...state, fight: null };
  if (present.has(fight.active)) return { ...state, fight: { ...fight, order } };
  const at = fight.order.findIndex(({ pawnId }) => pawnId === fight.active);
  const after = fight.order.slice(at + 1).find(({ pawnId }) => present.has(pawnId));
  const active = (after ?? order[0]!).pawnId;
  const round = after ? fight.round : fight.round + 1;
  return { ...state, fight: { ...fight, order, active, round, moved: 0 } };
}

/** Shows an area to everyone; no cell takes it away. */
export function setArea<S extends MapState>(state: S, cells: readonly Cell[]): S {
  if (!state.fight || (!cells.length && !state.fight.area)) return state;
  const { area: _, ...fight } = state.fight;
  return { ...state, fight: cells.length ? { ...fight, area: cells } : fight };
}

/** Finds the mark of a cell. */
export function markAt(state: Setting, { x, y }: Cell): Mark | undefined {
  return state.marks.find((mark) => mark.x === x && mark.y === y);
}

/** Leaves a mark on a cell, in place of the one that was there. */
export function putMark<S extends Setting>(state: S, mark: Mark): S {
  if (!isInside(state, mark)) return state;
  const others = state.marks.filter(
    ({ id, x, y }) => id !== mark.id && (x !== mark.x || y !== mark.y),
  );
  return { ...state, marks: [...others, mark] };
}

/** Takes a mark away. */
export function removeMark<S extends Setting>(state: S, markId: string): S {
  return { ...state, marks: state.marks.filter(({ id }) => id !== markId) };
}

/** Covers cells with an element, except that nothing is ever built on top of a pawn. */
export function paintMap<S extends Setting>(state: S, cells: readonly Cell[], brush: Brush): S {
  const free = isBlocking(brush) ? cells.filter((cell) => !pawnAt(state, cell)) : cells;
  const board = paint(state, free, brush);
  return board === state ? state : { ...state, ground: board.ground, things: board.things };
}

/** Gives what is explored the size of a board: what is added is not explored. */
export function fitFog(fog: Fog | null, board: Board): Fog | null {
  const width = widthOf(board);
  if (!fog || (fog.seen.length === heightOf(board) && fog.seen[0]?.length === width)) return fog;
  const seen = board.ground.map((_, y) => (fog.seen[y] ?? '').slice(0, width).padEnd(width, '.'));
  return { ...fog, seen };
}

/** Changes the size of a map; the pawns and the marks left outside are taken off. */
export function resizeMap(
  state: MapState,
  width: number,
  height: number,
  ground: Ground,
): MapState {
  const board = resize(state, width, height, ground);
  if (board === state) return state;
  return tidyFight({
    ...setArea(state, []),
    ...board,
    fog: fitFog(state.fog, board),
    pawns: state.pawns.filter((pawn) => cellsUnder(pawn).every((cell) => isInside(board, cell))),
    marks: state.marks.filter((mark) => isInside(board, mark)),
  });
}

/** Tells whether everything on a map received from outside respects the rules above. */
function isSetting(state: Setting): boolean {
  if (!isBoard(state)) return false;
  const { pawns, marks } = state;
  /** Tells whether a list never says the same thing twice. */
  const unique = (keys: readonly string[]) => new Set(keys).size === keys.length;
  return (
    unique(pawns.map(({ id }) => id)) &&
    unique(pawns.map(({ creatureId, number }) => `${creatureId} ${number}`)) &&
    pawns.every((pawn) => (isOut(pawn) ? hasRoom(state, pawn) : canStand(state, pawn, pawn.id))) &&
    unique(marks.map(({ id }) => id)) &&
    unique(marks.map(({ x, y }) => `${x},${y}`)) &&
    marks.every((mark) => isInside(state, mark))
  );
}

/** Tells whether what is explored was written for a board. */
export function isFog(fog: Fog | null, board: Board): boolean {
  if (!fog) return true;
  return (
    fog.seen.length === heightOf(board) &&
    fog.seen.every((row) => row.length === widthOf(board) && /^[o.]*$/.test(row))
  );
}

/** Tells whether a state received from outside respects the rules above. */
export function isMapState(state: MapState): boolean {
  if (!isSetting(state) || !isFog(state.fog, state)) return false;
  const { fight, pawns } = state;
  if (!fight) return true;
  const playing = new Set(fight.order.map(({ pawnId }) => pawnId));
  return (
    playing.size === fight.order.length &&
    playing.has(fight.active) &&
    [...playing].every((pawnId) => pawns.some(({ id }) => id === pawnId)) &&
    (fight.area ?? []).every((cell) => isInside(state, cell)) &&
    isSetting(fight.before)
  );
}
