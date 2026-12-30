import { type Board, type Cell, effectAt } from './board.ts';
import type { Side } from './campaign.ts';
import { type Pawn, type Setting, type Spot, cellsUnder, hasRoom, isOut } from './map-state.ts';

/** What a cell measures on the ground. */
export const METRES = 1.5;
export const FEET = 5;

/** Somewhere a pawn can stop, and how many cells of movement it costs. */
export interface Step extends Cell {
  readonly cost: number;
}

/** A length written by hand, for a regular expression: its number, then its unit. */
export const LENGTH =
  "(\\d+(?:[.,]\\d+)?)[- ]?(m(?![a-z])|m[eè]tres?|met(?:er|re)s?|ft\\.?|feet|foot|pieds?|')";

/** Reads a speed written by hand, as a number of cells: "9 m", "30 ft.". Null when the unit is missing. */
export function speedOf(text: string): number | null {
  const found = new RegExp(LENGTH, 'iu').exec(text);
  if (!found) return null;
  const length = Number(found[1]!.replace(',', '.'));
  const cell = /^m/iu.test(found[2]!) ? METRES : FEET;
  return Math.floor(length / cell + 0.01);
}

/** Reads a size written by hand, as a number of cells on a side. What is not understood takes one. */
export function sizeOf(text: string): number {
  const size = text.normalize('NFD').replace(/\p{M}/gu, '').trim().toLowerCase();
  if (/gargantu|gigantesque|^gig?$/u.test(size)) return 4;
  if (/\bhuge\b|\btres grande?\b|^tg$/u.test(size)) return 3;
  if (/\blarge\b|\bgrande\b|^g$/u.test(size)) return 2;
  return 1;
}

/** Counts the cells between two creatures, or between a creature and a cell; a diagonal counts for one. */
export function distance(from: Spot, to: Spot): number {
  /** Measures the gap along one axis. */
  const gap = (a: number, width: number, b: number, other: number) =>
    Math.max(b - (a + width - 1), a - (b + other - 1), 0);
  const { size = 1 } = from;
  const { size: other = 1 } = to;
  return Math.max(gap(from.x, size, to.x, other), gap(from.y, size, to.y, other));
}

/** Tells whether a creature can go through a place, whoever stands there. */
function isOpen(board: Board, spot: Spot): boolean {
  return cellsUnder(spot).every((cell) => ['walk', 'slow'].includes(effectAt(board, cell)));
}

/**
 * Lists the places a pawn can reach. Friends are crossed without stopping; enemies, walls and closed doors stop it, and
 * so does the corner of a wall. A cell that is hard to cross costs twice.
 */
export function reach(
  state: Setting,
  pawn: Pawn,
  cells: number,
  sideOf: (creatureId: string) => Side | undefined,
): Step[] {
  const { size } = pawn;
  const side = sideOf(pawn.creatureId);
  const others = state.pawns.filter((other) => other.id !== pawn.id && !isOut(other));
  const taken = new Set<string>();
  const closed = new Set<string>();
  for (const other of others) {
    const faced = sideOf(other.creatureId);
    const isEnemy = side !== faced && side !== 'other' && faced !== 'other';
    for (const { x, y } of cellsUnder(other)) {
      taken.add(`${x},${y}`);
      if (isEnemy) closed.add(`${x},${y}`);
    }
  }
  /** Tells whether none of the cells of a place is in a list. */
  const isFree = (spot: Spot, list: ReadonlySet<string>) =>
    cellsUnder(spot).every(({ x, y }) => !list.has(`${x},${y}`));

  const costs = new Map<string, Step>();
  // One list per cost: there are few of them, and the cheapest is always read first.
  const waiting: Step[][] = Array.from({ length: cells + 1 }, () => []);
  waiting[0]!.push({ x: pawn.x, y: pawn.y, cost: 0 });
  for (const steps of waiting) {
    for (const step of steps) {
      const key = `${step.x},${step.y}`;
      if (costs.has(key)) continue;
      costs.set(key, step);
      for (const dx of [-1, 0, 1]) {
        for (const dy of [-1, 0, 1]) {
          const next = { x: step.x + dx, y: step.y + dy, size };
          if ((!dx && !dy) || !isOpen(state, next) || !isFree(next, closed)) continue;
          const cutsCorner =
            dx !== 0 &&
            dy !== 0 &&
            !(
              isPassable(state, { x: next.x, y: step.y, size }) &&
              isPassable(state, { x: step.x, y: next.y, size })
            );
          if (cutsCorner) continue;
          const isSlow = cellsUnder(next).some((cell) => effectAt(state, cell) === 'slow');
          const cost = step.cost + (isSlow ? 2 : 1);
          if (cost <= cells) waiting[cost]!.push({ x: next.x, y: next.y, cost });
        }
      }
    }
  }
  return [...costs.values()].filter(({ x, y, cost }) => cost > 0 && isFree({ x, y, size }, taken));
}

/** Tells whether the scenery has no corner to go around: neither a wall nor a closed door. */
function isPassable(board: Board, spot: Spot): boolean {
  return hasRoom(board, spot) && cellsUnder(spot).every((cell) => effectAt(board, cell) !== 'open');
}
