import { Component, computed, input, model } from '@angular/core';
import type { Lineage, Lineages } from '@rules/choices';

/** The question a species asks: which elf, which dragon. Nobody has to answer at once. */
@Component({
  selector: 'app-lineage-pick',
  template: `
    <h3>{{ lineages().question }}</h3>
    @if (lineages().grouped) {
      <dl>
        @for (group of groups(); track group.about) {
          <dt>{{ group.about }}</dt>
          <dd class="chips">
            @for (one of group.options; track one.key) {
              <button
                type="button"
                class="chip"
                [attr.data-testid]="'lineage-' + one.key"
                [attr.aria-pressed]="one.key === key()"
                (click)="toggle(one)"
              >
                {{ one.short }}
              </button>
            }
          </dd>
        }
      </dl>
    } @else {
      <div class="cards">
        @for (one of lineages().options; track one.key) {
          <button
            type="button"
            class="choice"
            [attr.data-testid]="'lineage-' + one.key"
            [attr.aria-pressed]="one.key === key()"
            (click)="toggle(one)"
          >
            <strong>{{ one.short }}</strong>
            {{ one.about }}
          </button>
        }
      </div>
    }
  `,
  styles: `
    @use 'tokens' as *;

    :host {
      display: block;
      margin-bottom: $space-6;
    }
    h3 {
      margin-bottom: $space-3;
      font-size: $title-sm;
    }
    .cards {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: $space-2;
    }
    .choice {
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      justify-content: flex-start;
      gap: $space-1;
      padding: $space-3 $space-4;
      line-height: 1.25;
    }
    strong {
      font: 400 #{$title-sm}/#{1.15} $font-title;
    }
    dl {
      display: grid;
      grid-template-columns: max-content 1fr;
      align-items: center;
      gap: $space-2 $space-6;
      margin: 0;
    }
    dt {
      color: $color-soft;
    }
    dd {
      margin: 0;
    }
    @media (max-width: $medium) {
      .cards {
        grid-template-columns: 1fr;
      }
    }
  `,
})
export class LineagePick {
  readonly lineages = input.required<Lineages>();
  /** The one taken; empty while nothing is chosen. */
  readonly key = model.required<string>();
  /** The dragons, put together by what they breathe. */
  protected readonly groups = computed(() => {
    const { options } = this.lineages();
    return [...new Set(options.map(({ about }) => about))].map((about) => ({
      about,
      options: options.filter((one) => one.about === about),
    }));
  });

  /** Takes a lineage, or leaves it. */
  protected toggle({ key }: Lineage): void {
    this.key.update((taken) => (taken === key ? '' : key));
  }
}
