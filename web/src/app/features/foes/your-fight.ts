import { Component, computed, inject, input, linkedSignal } from '@angular/core';
import { MAX_NAME } from '@rules/campaign';
import { plain } from '@rules/choices';
import { MAX_GROUP } from '@rules/map-state';
import { Language } from '../../core/language';
import { Stepper } from '../../shared/stepper';
import { ForecastView } from './forecast';
import type { Model } from './model';
import { NewFoeStore } from './new-foe-store';

/** Beside the enemy chosen: how many, what the fight becomes, and the button that takes it to the map. */
@Component({
  selector: 'app-your-fight',
  imports: [ForecastView, Stepper],
  template: `
    @let words = t().foe;
    @if (store.map()) {
      <h2>{{ words.yourFight }}</h2>
      @if (store.isAhead() && group()) {
        <p class="soft" data-testid="against">{{ words.against(group(), facing()) }}</p>
      }
      <div class="count">
        <span id="count-title">{{ t().fight.howMany }}</span>
        <app-stepper
          aria-labelledby="count-title"
          [value]="count()"
          [min]="1"
          [max]="max"
          (changed)="count.set($event)"
        />
      </div>
      @if (store.isAhead()) {
        <app-forecast
          [more]="{ creature: model(), count: count() }"
          [isFeminine]="model().isFeminine"
        />
      }
    } @else {
      <h2>{{ words.yourCampaign }}</h2>
      <p class="soft">{{ words.sheetReady }}</p>
    }
    @if (store.failed()) {
      <p class="error" role="alert">{{ t().failed }}</p>
    }
    <button
      type="button"
      class="button button-main"
      data-testid="add"
      [disabled]="store.busy()"
      (click)="add()"
    >
      {{ action() }}
    </button>
  `,
  styles: `
    @use 'tokens' as *;

    :host {
      display: grid;
      align-content: start;
      gap: $space-4;
    }
    h2 {
      font-size: $title-md;
    }
    p {
      line-height: 1.3;
    }
    .count {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: $space-3;
      font-weight: 700;
    }
    .button {
      padding: $space-2 $space-4;
      line-height: 1.15;
      text-wrap: balance;
    }
  `,
})
export class YourFight {
  readonly model = input.required<Model>();
  protected readonly t = inject(Language).texts;
  protected readonly store = inject(NewFoeStore);
  protected readonly max = MAX_GROUP;
  /** How many of them: one again for each enemy looked at. */
  protected readonly count = linkedSignal({ source: () => this.model().id, computation: () => 1 });
  /** The players who count: “4 players of level 3”. */
  protected readonly group = computed(() => {
    const levels = this.store.fight().players.map(({ sheet }) => sheet.level!);
    if (!levels.length) return '';
    return this.t().foe.group(levels.length, Math.min(...levels), Math.max(...levels));
  });
  /** The enemies already on the map. */
  protected readonly facing = computed(() => {
    const known = new Set(this.store.ready().map(({ name }) => plain(name)));
    return this.store.fight().foes.map(({ creature: { name }, count }) => ({
      name,
      count,
      isKnown: known.has(plain(name)),
    }));
  });
  /** What the button does, with the name of the enemy when it is a common one. */
  protected readonly action = computed(() => {
    const { foe } = this.t();
    const { name, isFeminine, from } = this.model();
    if (from) return this.store.map() ? foe.copyAndPlace(this.count()) : foe.copyHere;
    return this.store.map()
      ? foe.place(this.count(), name, isFeminine)
      : foe.join(name, isFeminine);
  });

  /** Adds the enemy to the campaign, with a sheet of its own. */
  protected async add(): Promise<void> {
    const { id, name, look, sheet, from } = this.model();
    const { figure, imageId } = look;
    // A picture belongs to its campaign: it does not follow an enemy into another one.
    const isHere = this.store.campaign.value()?.creatures.some((one) => one.id === id);
    await this.store.add(
      {
        name: from && isHere ? this.t().foe.copyOf(name).slice(0, MAX_NAME) : name,
        figure,
        imageId: isHere ? imageId : null,
        sheet,
      },
      this.count(),
    );
  }
}
