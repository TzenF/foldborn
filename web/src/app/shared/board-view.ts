import { Component, computed, inject, input } from '@angular/core';
import { type Board, type Cell, groundAt, heightOf, widthOf } from '@rules/board';
import type { Creature } from '@rules/campaign';
import type { PlacedArea } from '@rules/effect-area';
import { isOnPicture } from '@rules/elements';
import type { Frame } from '@rules/fight';
import { type Pawn, cellsUnder } from '@rules/map-state';
import type { PicturedBoard } from '@rules/picture';
import { pieceUrl } from '../core/api';
import { Language } from '../core/language';
import { CELL, areasOf, coverOf } from './areas';
import { Drawing } from './drawing';
import { edgeOf, outlineOf } from './edge';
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
  readonly board = input.required<Board & Partial<PicturedBoard>>();
  readonly pawns = input<readonly Pawn[]>([]);
  readonly creatures = input<readonly Creature[]>([]);
  /** The pawns already prepared, when more than their name must be written on them. */
  readonly tokens = input<readonly Token[]>();
  readonly signs = input<readonly Sign[]>([]);
  /** The part of the map to show; the whole of it otherwise. */
  readonly frame = input<Frame>();
  /** The cells where the active pawn can go. */
  readonly zone = input<readonly Cell[]>([]);
  /** The cells of a spell, a breath or an explosion. */
  readonly area = input<readonly Cell[]>([]);
  /** Its true shape, while the game master aims it. */
  readonly aim = input<PlacedArea | null>(null);
  /** The cells that the players have not explored: darkened for the game master. */
  readonly dark = input<readonly Cell[]>([]);
  /** The rectangle being drawn to uncover some cells, or to hide them again. */
  readonly swept = input<Frame | null>(null);
  /** The door chosen, to open or to shut. */
  readonly door = input<Cell | null>(null);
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
  /** The picture under the map, cell by cell, wherever no other ground covers it. */
  protected readonly pieces = computed(() => {
    const board = this.board();
    const { picture } = board;
    if (!picture) return [];
    return board.ground.flatMap((row, y) =>
      [...row].flatMap((_, x) => {
        const ground = groundAt(board, { x, y });
        return ground && isOnPicture(ground) ? { x, y, url: pieceUrl(picture, { x, y }) } : [];
      }),
    );
  });
  protected readonly veil = computed(() => coverOf(this.dark()));
  protected readonly frontier = computed(() => edgeOf(this.dark(), this.board()));
  /** The defeated first, the chosen and the active ones last: what matters is never covered. */
  protected readonly drawn = computed(() => {
    const chosen = new Set([...this.selected(), this.active()]);
    const dark = new Set(this.dark().map(({ x, y }) => `${x},${y}`));
    /** Tells how high a pawn is in the pile. */
    const rank = ({ id, out }: Token) => (out ? 0 : chosen.has(id) ? 2 : 1);
    return [...(this.tokens() ?? tokensOf(this.pawns(), this.creatures()))]
      .sort((a, b) => rank(a) - rank(b))
      .map((token) => ({
        ...token,
        left: (token.x + token.size / 2) * CELL,
        middle: (token.y + token.size / 2) * CELL,
        isDark: dark.size > 0 && cellsUnder(token).every(({ x, y }) => dark.has(`${x},${y}`)),
        isActive: token.id === this.active(),
        isSelected: this.selected().includes(token.id),
        ink: token.out || token.look.side === 'foe' ? '#fff' : '#1d1020',
      }));
  });
  /** The edge of the zone, drawn in one line. */
  protected readonly edge = computed(() => {
    const zone = this.zone();
    return zone.length ? edgeOf([...zone, ...this.drawn().filter(({ isActive }) => isActive)]) : '';
  });
  protected readonly areaEdge = computed(() => edgeOf(this.area()));
  protected readonly outline = computed(() => {
    const aim = this.aim();
    return aim && outlineOf(aim);
  });

  /** Guesses how wide a few words are, for the strip behind them. */
  protected widthOf(text: string, size: number): number {
    return Math.max(size * 1.35, text.length * size * 0.5 + size * 0.55);
  }
}
