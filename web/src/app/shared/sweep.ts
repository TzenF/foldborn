import { computed, signal } from '@angular/core';
import { type Board, type Cell, heightOf, widthOf } from '@rules/board';
import type { Frame } from '@rules/fight';
import { rectangle } from '@rules/fog';

/** A rectangle of cells being drawn on a map, with the pointer or with Shift and the arrow keys. */
export class Sweep {
  private readonly ends = signal<readonly [from: Cell, to: Cell] | null>(null);
  readonly isOn = computed(() => !!this.ends());
  /** What it covers, to draw it. */
  readonly frame = computed<Frame | null>(() => {
    const ends = this.ends();
    if (!ends) return null;
    const [{ x, y }, last] = [rectangle(...ends)[0]!, rectangle(...ends).at(-1)!];
    return { x, y, width: last.x - x + 1, height: last.y - y + 1 };
  });

  /** Starts from a cell. */
  start(cell: Cell): void {
    this.ends.set([cell, cell]);
  }

  /** Goes on up to another cell, without leaving the board. */
  reach({ x, y }: Cell, board: Board): void {
    const cell = {
      x: Math.min(Math.max(x, 0), widthOf(board) - 1),
      y: Math.min(Math.max(y, 0), heightOf(board) - 1),
    };
    this.ends.update((ends) => ends && [ends[0], cell]);
  }

  /** Ends the rectangle and gives its cells. */
  end(): Cell[] {
    const ends = this.ends();
    this.drop();
    return ends ? rectangle(...ends) : [];
  }

  /** Forgets the rectangle. */
  drop(): void {
    this.ends.set(null);
  }
}
