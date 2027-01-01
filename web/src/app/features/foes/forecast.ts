import { Component, computed, inject, input } from '@angular/core';
import { type Foes, forecastOf, levelOf, powerText } from '@rules/difficulty';
import { Language } from '../../core/language';
import { Gauge } from '../../shared/gauge';
import { NewFoeStore } from './new-foe-store';

/** What the fight of the map becomes with the enemy being chosen. */
@Component({
  selector: 'app-forecast',
  imports: [Gauge],
  template: `
    @let words = t().foe;
    @let fight = store.fight();
    @let forecast = this.forecast();
    @if (fight.players.length) {
      <div>
        <h3 data-testid="forecast">
          {{
            forecast.rank
              ? words.withIt(more().count, isFeminine(), forecast.rank)
              : words.unknownRank
          }}
        </h3>
        <app-gauge [fight]="fight" [now]="forecast.now" [then]="forecast.then" />
      </div>
      @if (forecast.rank) {
        <p>{{ words.says[forecast.rank] }}</p>
      }
      @if (forecast.uncounted.length) {
        <p class="note" data-testid="not-counted">{{ words.notCounted(uncounted()) }}</p>
      }
      @if (unknown().length) {
        <p class="note" data-testid="no-level">{{ words.noLevel(unknown()) }}</p>
      }
      @if (forecast.strong; as strong) {
        <p class="warning" data-testid="strong">
          <strong>{{ words.strongTitle(powerOf(strong), levelOf(fight.players)!) }}</strong>
          {{ words.strongHelp }}
        </p>
      }
      @if (forecast.isCrowd) {
        <p class="warning" data-testid="crowd">{{ words.crowd }}</p>
      }
    } @else {
      <p class="note" data-testid="nobody">{{ words.nobody }}</p>
    }
  `,
  styles: `
    @use 'tokens' as *;

    :host {
      display: grid;
      gap: $space-3;
      line-height: 1.3;
    }
    h3 {
      margin-bottom: $space-2;
      font-size: $text-lg;
    }
    .note {
      color: $color-hero;
    }
    .warning {
      padding: $space-2 $space-4;
      border-left: 4px solid $color-hero;
      background: $color-black;
    }
  `,
})
export class ForecastView {
  /** The enemy being chosen, and how many of it. */
  readonly more = input.required<Foes>();
  readonly isFeminine = input(false);
  protected readonly t = inject(Language).texts;
  protected readonly store = inject(NewFoeStore);
  protected readonly levelOf = levelOf;
  protected readonly forecast = computed(() => forecastOf(this.store.fight(), this.more()));
  protected readonly uncounted = computed(() =>
    this.forecast().uncounted.map(({ creature: { name }, count }) => ({ name, count })),
  );
  protected readonly unknown = computed(() => this.store.fight().unknown.map(({ name }) => name));

  /** Writes the power of an enemy. */
  protected powerOf({ creature }: Foes): string {
    return powerText(creature.sheet.power ?? 0);
  }
}
