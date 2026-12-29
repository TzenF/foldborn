import { Component, computed, inject, input } from '@angular/core';
import type { PlayersView } from '@rules/players-view';
import { Language } from '../../core/language';
import { CreatureToken } from '../../shared/creature-token';
import { wordsOf } from './seen';

/** What a character carries, in the order the players read it. */
const KINDS = ['weapons', 'spells', 'items'] as const;
/** Above this many things, they follow one another instead of having a line each. */
const MANY = 8;
/** Above this many letters, a word would be cut in two at the usual size. */
const WIDE = 9;
/** Above this many letters, a name would push the group off the screen. */
const LONG = 16;

/** What the players read beside the map, from the other end of the table. It never says what they could do. */
@Component({
  selector: 'app-players-panel',
  imports: [CreatureToken],
  templateUrl: './players-panel.html',
  styleUrl: './players-panel.scss',
  host: { '[class.full]': 'isLong()' },
})
export class PlayersPanel {
  readonly view = input.required<PlayersView>();
  protected readonly t = inject(Language).texts;
  protected readonly wordsOf = wordsOf;
  protected readonly active = computed(() => this.pawn(this.view().fight?.active));
  protected readonly turn = computed(() => this.view().fight?.turn ?? null);
  protected readonly next = computed(() => this.pawn(this.view().fight?.next));
  protected readonly isDown = computed(() => this.active()?.word === 'dying');
  protected readonly kinds = KINDS;
  protected readonly isLong = computed(() => {
    const turn = this.turn();
    return !!turn && KINDS.reduce((sum, kind) => sum + turn[kind].length, 0) > MANY;
  });
  protected readonly isLongName = computed(() => {
    const name = this.active()?.name ?? '';
    return name.length > LONG || name.split(/\s+/u).some((word) => word.length > WIDE);
  });
  protected readonly group = computed(() =>
    this.view().pawns.filter(({ side }) => side === 'hero'),
  );

  /** Finds a pawn the players see. */
  private pawn(id: string | null | undefined) {
    return this.view().pawns.find((pawn) => pawn.id === id);
  }
}
