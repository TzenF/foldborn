import { Component, ElementRef, afterRenderEffect, inject, input } from '@angular/core';
import { Language } from '../../core/language';
import { CreatureToken } from '../../shared/creature-token';
import type { Look } from '../../shared/pawn';

/** One place in the order of the turns. */
export interface Place {
  readonly id: string;
  readonly look: Look;
  readonly label: string;
  readonly hidden: boolean;
}

/** The band above the map: the round, and who plays in which order. */
@Component({
  selector: 'app-turns',
  imports: [CreatureToken],
  template: `
    <strong class="round" data-testid="round">{{ t().fight.round(round()) }}</strong>
    <ol [attr.aria-label]="t().fight.order">
      @for (place of places(); track place.id) {
        <li
          data-testid="turn"
          [class]="place.look.side"
          [class.active]="place.id === active()"
          [class.hidden]="place.hidden"
          [attr.aria-current]="place.id === active() || null"
        >
          <app-creature-token [look]="place.look" />
          {{ place.label }}
        </li>
      }
    </ol>
  `,
  styles: `
    @use 'tokens' as *;

    :host {
      display: flex;
      align-items: center;
      gap: $space-6;
      min-width: 0;
    }
    .round {
      flex: none;
      font: 400 #{$title-md}/#{1} $font-title;
    }
    ol {
      display: flex;
      align-items: center;
      gap: $space-2;
      margin: 0;
      padding: 0;
      list-style: none;
      overflow-x: auto;
      scrollbar-width: none;
    }
    li {
      flex: none;
      min-width: $control;
      font-size: $text-sm;
      font-weight: 700;
      line-height: 1;
      text-align: center;
    }
    app-creature-token {
      width: 2.5rem;
      margin: 0 auto 2px;
    }
    .hidden {
      opacity: 0.65;
    }
    .active {
      display: flex;
      align-items: center;
      gap: $space-2;
      padding: $space-1 $space-4 $space-1 $space-2;
      background: $color-neutral;
      color: $color-ink;
      font: 400 #{$title-sm}/#{1} $font-title;
      opacity: 1;
      app-creature-token {
        width: $token-sm;
        margin: 0;
      }
    }
    .active.hero {
      background: $color-hero;
    }
    .active.foe {
      background: $color-foe;
      color: $color-text;
    }
    // On a phone, who plays matters more than the number of the round.
    @media (max-width: $phone), (max-height: $flat) {
      .round {
        display: none;
      }
      li {
        font-size: $text-sm;
      }
      app-creature-token {
        width: 2.25rem;
      }
      .active {
        padding: $space-1 $space-3 $space-1 $space-1;
        font-size: $text-lg;
        app-creature-token {
          width: 2.375rem;
        }
      }
    }
  `,
})
export class Turns {
  readonly round = input.required<number>();
  readonly places = input.required<readonly Place[]>();
  readonly active = input.required<string | null>();
  protected readonly t = inject(Language).texts;

  /** Keeps the one who plays in sight when the band is longer than the window. */
  constructor() {
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    afterRenderEffect(() => {
      this.active();
      this.places();
      const list = host.querySelector('ol')!;
      const turn = host.querySelector<HTMLElement>('.active');
      if (turn)
        list.scrollLeft =
          turn.offsetLeft - list.offsetLeft - (list.clientWidth - turn.offsetWidth) / 2;
    });
  }
}
