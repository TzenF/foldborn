import { Component, computed, inject, input } from '@angular/core';
import { type Board, type Cell, heightOf, widthOf } from '@rules/board';
import type { Creature } from '@rules/campaign';
import type { Frame } from '@rules/fight';
import type { Pawn } from '@rules/map-state';
import { Language } from '../core/language';

import { CELL, areasOf } from './areas';
import { Drawing } from './drawing';
import { PawnToken, RINGS } from './pawn';
import { type Token, tokensOf } from './tokens';

/** A trap or a note, drawn for who may see it. */
export interface Sign extends Cell {
  readonly kind: 'trap' | 'note';
  /** The players see it too. */
  readonly shown: boolean;
}

let boards = 0;

/** Draws a map and its pawns. It only shows: the page decides what a click does. */
@Component({
  selector: 'app-board-view',
  imports: [Drawing, PawnToken],
  templateUrl: './board-view.html',
  styles: `
    :host,
    svg {
      display: block;
      width: 100%;
      height: 100%;
    }
    text {
      font:
        700 1px 'Alegreya Sans',
        sans-serif;
    }
  `,
})
export class BoardView {
  readonly board = input.required<Board>();
  readonly pawns = input<readonly Pawn[]>([]);
  readonly creatures = input<readonly Creature[]>([]);
  /** The pawns already prepared, when more than their name must be written on them. */
  readonly tokens = input<readonly Token[]>();
  readonly signs = input<readonly Sign[]>([]);
  /** The part of the map to show; the whole of it otherwise. */
  readonly frame = input<Frame>();
  /** The cells where the active pawn can go. */
  readonly zone = input<readonly Cell[]>([]);
  readonly active = input<string | null>(null);
  readonly selected = input<readonly string[]>([]);
  /** A cell chosen for what stands on it. */
  readonly picked = input<Cell | null>(null);
  readonly target = input<Cell | null>(null);
  /** What to write beside the cell aimed at. */
  readonly tip = input('');
  protected readonly t = inject(Language).texts;
  protected readonly cell = CELL;
  protected readonly rings = RINGS;
  /** Several maps can be on one page: each names its patterns its own way. */
  protected readonly name = `board${(boards += 1)}-`;
  protected readonly width = computed(() => widthOf(this.board()));
  protected readonly height = computed(() => heightOf(this.board()));
  protected readonly viewBox = computed(() => {
    const whole = { x: 0, y: 0, width: this.width(), height: this.height() };
    const { x, y, width, height } = this.frame() ?? whole;
    return [x, y, width, height].map((side) => side * CELL).join(' ');
  });
  protected readonly areas = computed(() => areasOf(this.board()));
  /** The defeated first, the chosen and the active ones last: what matters is never covered. */
  protected readonly drawn = computed(() => {
    const chosen = new Set([...this.selected(), this.active()]);
    /** Tells how high a pawn is in the pile. */
    const rank = ({ id, out }: Token) => (out ? 0 : chosen.has(id) ? 2 : 1);
    return [...(this.tokens() ?? tokensOf(this.pawns(), this.creatures()))]
      .sort((a, b) => rank(a) - rank(b))
      .map((token) => ({
        ...token,
        left: (token.x + token.size / 2) * CELL,
        middle: (token.y + token.size / 2) * CELL,
        isActive: token.id === this.active(),
        isSelected: this.selected().includes(token.id),
        ink: token.out || token.look.side === 'foe' ? '#fff' : '#1d1020',
      }));
  });
  /** The edge of the zone, drawn in one line. */
  protected readonly edge = computed(() => {
    const zone = this.zone();
    if (!zone.length) return '';
    const inside = new Set(
      [...zone, ...this.drawn().filter(({ isActive }) => isActive)].map(({ x, y }) => `${x},${y}`),
    );
    return [...inside]
      .map((key) => key.split(',').map(Number) as [number, number])
      .map(([x, y]) => {
        /** Draws a side of a cell when the zone stops there. */
        const side = (dx: number, dy: number, path: string) =>
          inside.has(`${x + dx},${y + dy}`) ? '' : path;
        const [left, top] = [x * CELL, y * CELL];
        return (
          side(0, -1, `M${left} ${top}h${CELL}`) +
          side(0, 1, `M${left} ${top + CELL}h${CELL}`) +
          side(-1, 0, `M${left} ${top}v${CELL}`) +
          side(1, 0, `M${left + CELL} ${top}v${CELL}`)
        );
      })
      .join('');
  });

  /** Guesses how wide a few words are, for the strip behind them. */
  protected widthOf(text: string, size: number): number {
    return Math.max(size * 1.35, text.length * size * 0.5 + size * 0.55);
  }
}
