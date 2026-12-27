import { Component, computed, inject, input, model } from '@angular/core';
import type { Raise } from '@rules/choices';
import { type Ability, MAX_SCORE } from '@rules/sheet';
import { Language } from '../../core/language';
import { Stepper } from '../../shared/stepper';
import { HeroStore } from '../hero/hero-store';

/** Shares a few points between some abilities, and shows what each one becomes. */
@Component({
  selector: 'app-points',
  imports: [Stepper],
  template: `
    @for (row of rows(); track row.ability) {
      <div class="row" [attr.data-testid]="'point-' + row.ability">
        <span>{{ t().sheet.abilities[row.ability] }}</span>
        <strong>{{ row.score }}</strong>
        <app-stepper
          [attr.aria-label]="t().sheet.abilities[row.ability]"
          [value]="row.more"
          [max]="most"
          (changed)="set(row.ability, $event)"
        />
      </div>
    }
    @if (taken() > count()) {
      <p class="hint" data-testid="points-hint">{{ t().choices.tooManyPoints(count()) }}</p>
    }
  `,
  styles: `
    @use 'tokens' as *;

    :host {
      display: grid;
      gap: $space-2;
      max-width: 24rem;
    }
    .row {
      display: grid;
      grid-template-columns: 1fr auto auto;
      align-items: center;
      gap: $space-4;
    }
    .row strong {
      font: 400 #{$title-sm}/#{1} $font-title;
    }
    .hint {
      color: $color-hero;
    }
  `,
})
export class Points {
  readonly abilities = input.required<readonly Ability[]>();
  /** How many points the rules give. */
  readonly count = input.required<number>();
  readonly by = model.required<Raise>();
  protected readonly t = inject(Language).texts;
  /** No rule adds more than this to one ability at once. */
  protected readonly most = 2;
  private readonly store = inject(HeroStore);
  protected readonly rows = computed(() =>
    this.abilities().map((ability) => {
      const more = this.by()[ability] ?? 0;
      const score = this.store.sheet().abilities[ability];
      const raised = score === null ? '' : Math.max(score, Math.min(score + more, MAX_POINTS));
      return { ability, more, score: raised };
    }),
  );
  protected readonly taken = computed(() =>
    Object.values(this.by()).reduce((sum, more) => sum + more, 0),
  );

  /** Changes the points of one ability. */
  protected set(ability: Ability, more: number): void {
    this.by.update((by) => ({ ...by, [ability]: more }));
  }
}

/** Where the points of a player stop; a sheet can hold more, written by hand. */
const MAX_POINTS = Math.min(20, MAX_SCORE);
