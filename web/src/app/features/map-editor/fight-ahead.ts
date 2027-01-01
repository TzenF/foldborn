import { Component, ElementRef, computed, inject, input, output, viewChild } from '@angular/core';
import { type Difficulty, type Foes, forecastOf, powerText } from '@rules/difficulty';
import { Language } from '../../core/language';
import { Gauge } from '../../shared/gauge';

/** How many remarks fit under the gauge; the others are behind “Why?”. */
const MAX_NOTES = 2;

/** Above the button that starts the fight: how hard it will be, with the enemies in hand if there are any. */
@Component({
  selector: 'app-fight-ahead',
  imports: [Gauge],
  template: `
    @let words = t().foe;
    @if (fight().foes.length || hand()) {
      @if (fight().players.length) {
        <div class="top">
          <strong data-testid="difficulty" aria-live="polite">{{ title() }}</strong>
          @if (fight().foes.length) {
            <button #button type="button" class="link" data-testid="why" (click)="why.emit()">
              {{ words.why }}
            </button>
          }
        </div>
        <app-gauge [fight]="fight()" [now]="forecast().now" [then]="forecast().then" />
        @for (note of notes(); track note) {
          <p data-testid="note">{{ note }}</p>
        }
      } @else {
        <p data-testid="note">{{ words.nobody }}</p>
      }
    }
  `,
  styles: `
    @use 'tokens' as *;

    :host {
      display: grid;
      flex: none;
      gap: $space-1;
    }
    .top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: $space-2;
    }
    strong {
      font: 400 #{$text-lg}/#{1.1} $font-title;
    }
    .link {
      flex: none;
      min-height: $control-sm;
      padding: 0 $space-3;
    }
    p {
      color: $color-hero;
      font-size: $text-sm;
      line-height: 1.2;
    }
  `,
})
export class FightAhead {
  readonly fight = input.required<Difficulty>();
  /** The enemies about to be placed. */
  readonly hand = input<Foes | null>(null);
  readonly why = output();
  /** Where the cursor comes back once the explanation is closed. */
  readonly button = viewChild<ElementRef<HTMLButtonElement>>('button');
  protected readonly t = inject(Language).texts;
  protected readonly forecast = computed(() => forecastOf(this.fight(), this.hand()));
  protected readonly title = computed(() => {
    const { foe } = this.t();
    const { rank } = this.forecast();
    const hand = this.hand();
    if (!rank) return foe.unknownRank;
    const counts = hand && hand.creature.sheet.power !== null;
    return counts ? foe.becomes(rank) : foe.ranks[rank];
  });
  /** What the gauge leaves out, then what it does not say. */
  protected readonly notes = computed(() => {
    const { foe } = this.t();
    const { uncounted, strong, isCrowd } = this.forecast();
    const unknown = this.fight().unknown.map(({ name }) => name);
    return [
      uncounted.length &&
        foe.notCounted(uncounted.map(({ creature: { name }, count }) => ({ name, count }))),
      unknown.length && foe.noLevel(unknown),
      strong && foe.strong(powerText(strong.creature.sheet.power!)),
      isCrowd && foe.crowd,
    ]
      .filter((note) => typeof note === 'string')
      .slice(0, MAX_NOTES);
  });
}
