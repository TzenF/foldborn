import { Component, computed, inject } from '@angular/core';
import { Language } from '../../core/language';
import { CreatureToken } from '../../shared/creature-token';
import { FightStore } from './fight-store';

/** How many tokens fit beside the turns. */
const MOST = 5;

/** Beside the turns, for the game master alone: how many wait to come in. It opens the list of them. */
@Component({
  selector: 'app-fight-on-hold',
  imports: [CreatureToken],
  template: `
    <button
      type="button"
      data-testid="on-hold"
      [attr.aria-expanded]="store.panel() === 'order'"
      (click)="store.open('order')"
    >
      @for (pawn of first(); track pawn.id) {
        <app-creature-token [look]="store.creatureOf(pawn)!" />
      }
      <span>{{ t().fight.waitCount(store.onHold().length) }}</span>
    </button>
  `,
  styles: `
    @use 'tokens' as *;

    button {
      @include facet($color-ground);

      display: flex;
      align-items: center;
      gap: $space-3;
      min-height: $control;
      padding: $space-1 $space-4 $space-1 $space-3;
      font-weight: 700;
      cursor: pointer;
      &:hover {
        --face: #{$color-action};
      }
      &[aria-expanded='true'] {
        --face: #{$color-text};
        color: $color-ink;
      }
    }
    app-creature-token {
      width: 2.125rem;
      // One over the other, like a pile of tokens.
      & + app-creature-token {
        margin-left: -$space-6;
      }
    }
    @media (max-width: $medium) {
      app-creature-token {
        display: none;
      }
    }
  `,
})
export class OnHold {
  protected readonly t = inject(Language).texts;
  protected readonly store = inject(FightStore);
  protected readonly first = computed(() => this.store.onHold().slice(0, MOST));
}
