import type { Cell } from '@rules/board';
import type { Frame } from '@rules/fight';
import type { Spot } from '@rules/map-state';

/** How large something is on the screen, in pixels. */
export interface Size {
  readonly width: number;
  readonly height: number;
}

/** The smallest cell on which a name can be read, and the largest one that is still useful. */
const READABLE = 38;
const LARGEST = 160;

/** Tells how many pixels a cell takes when a part of the map fills a screen. */
export function cellIn(frame: Size, screen: Size): number {
  return Math.min(screen.width / frame.width, screen.height / frame.height);
}

/** Places a length inside another one, or in its middle when it is longer. */
function inside(start: number, length: number, from: number, size: number): number {
  if (length >= size) return from + (size - length) / 2;
  return Math.min(Math.max(start, from), from + size - length);
}

/** Shows as much as the screen can hold around a point, without leaving the frame. */
function around(middle: Cell, cell: number, screen: Size, frame: Frame): Frame {
  const [width, height] = [screen.width / cell, screen.height / cell];
  return {
    x: inside(middle.x - width / 2, width, frame.x, frame.width),
    y: inside(middle.y - height / 2, height, frame.y, frame.height),
    width,
    height,
  };
}

/** Keeps the frame when it can be read on this screen; otherwise shows only what is around a point. */
export function closeUp(frame: Frame, screen: Size, middle: Cell | null): Frame {
  if (!screen.width || !screen.height || !middle || cellIn(frame, screen) >= READABLE) return frame;
  return around(middle, READABLE, screen, frame);
}

/** Finds the middle of what stands on the map. */
export function middleOf({ x, y, size = 1 }: Spot): Cell {
  return { x: x + size / 2, y: y + size / 2 };
}

/**
 * Finds what to look at while nobody has a turn: the middle of the group, or the one who has the most of the others around
 * when they are too far apart for the screen.
 */
export function middleOfGroup(group: readonly Spot[], screen: Size): Cell | null {
  if (!group.length) return null;
  const places = group.map(middleOf);
  const [columns, rows] = [places.map(({ x }) => x), places.map(({ y }) => y)];
  const middle = {
    x: (Math.min(...columns) + Math.max(...columns)) / 2,
    y: (Math.min(...rows) + Math.max(...rows)) / 2,
  };
  // Half a cell less on each side: the whole pawn must be in sight.
  const [far, high] = [screen.width, screen.height].map((side) => (side / READABLE - 1) / 2);
  /** Counts who is in sight around a point. */
  const inSight = (at: Cell) =>
    places.filter(({ x, y }) => Math.abs(x - at.x) <= far! && Math.abs(y - at.y) <= high!).length;
  return [middle, ...places].reduce((best, at) => (inSight(at) > inSight(best) ? at : best));
}

/** Moves and enlarges what is shown, so that the point of the map under the fingers follows them. */
export function pinched(
  shown: Frame,
  screen: Size,
  board: Size,
  from: Cell,
  to: Cell,
  scale: number,
): Frame {
  const whole = { x: 0, y: 0, width: board.width, height: board.height };
  const before = cellIn(shown, screen);
  const cell = Math.min(Math.max(before * scale, cellIn(whole, screen)), LARGEST);
  // The frame is drawn in the middle of the screen, on its shorter side too.
  const point = {
    x: shown.x + shown.width / 2 + (from.x - screen.width / 2) / before,
    y: shown.y + shown.height / 2 + (from.y - screen.height / 2) / before,
  };
  const middle = {
    x: point.x - (to.x - screen.width / 2) / cell,
    y: point.y - (to.y - screen.height / 2) / cell,
  };
  return around(middle, cell, screen, whole);
}
