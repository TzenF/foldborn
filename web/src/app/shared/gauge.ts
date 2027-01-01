import { Component, booleanAttribute, computed, inject, input } from '@angular/core';
import { type Difficulty, RANKS, filledBy, rankOf } from '@rules/difficulty';
import { Language } from '../core/language';

/** How wide a part of the gauge is, and how far the next one starts. */
const WIDE = 100;
const STEP = 104;

/** How hard a fight is, on three facets: easy, moderate, hard. What is in hand is hatched. */
@Component({
  selector: 'app-gauge',
  template: `
    <svg viewBox="-1 -1 310 22" aria-hidden="true">
      @for (part of parts(); track part.rank) {
        <g [class]="part.rank">
          <pattern
            [id]="'gauge-hatch-' + part.rank"
            width="7"
            height="7"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(45)"
          >
            <rect width="4" height="7" fill="currentColor" />
          </pattern>
          <clipPath [id]="'gauge-facet-' + part.rank"><path [attr.d]="part.shape" /></clipPath>
          <path class="empty" [attr.d]="part.shape" />
          <g [attr.clip-path]="'url(#gauge-facet-' + part.rank + ')'">
            <rect
              data-testid="then"
              height="20"
              [attr.x]="part.x"
              [attr.width]="part.then"
              [attr.fill]="'url(#gauge-hatch-' + part.rank + ')'"
            />
            <rect
              data-testid="now"
              height="20"
              [attr.x]="part.x"
              [attr.width]="part.now"
              fill="currentColor"
            />
          </g>
          <path class="edge" [attr.d]="part.shape" />
        </g>
      }
    </svg>
    <div class="names">
      @for (part of parts(); track part.rank) {
        <span [class.on]="part.rank === rank()">
          {{ t().foe.words[part.rank] }}
          @if (numbers()) {
            <br />{{ t().foe.limit(part.limit) }}
          }
        </span>
      }
    </div>
  `,
  styles: `
    @use 'tokens' as *;

    :host {
      display: grid;
      gap: $space-1;
    }
    svg {
      display: block;
      width: 100%;
    }
    .easy {
      color: $color-easy;
    }
    .moderate {
      color: $color-hero;
    }
    .hard {
      color: $color-hard;
    }
    .empty {
      fill: $color-black;
    }
    .edge {
      fill: none;
      stroke: $color-neutral;
      stroke-opacity: 0.45;
      stroke-width: 1.5;
    }
    .names {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      color: $color-soft;
      font-size: $text-sm;
      line-height: 1.2;
    }
    .on {
      color: $color-text;
      font-weight: 700;
    }
  `,
})
export class Gauge {
  /** What the group can face. */
  readonly fight = input.required<Pick<Difficulty, 'limits'>>();
  /** The experience points of the enemies placed, then with those in hand. */
  readonly now = input.required<number>();
  readonly then = input<number>();
  /** Writes how far each part goes. */
  readonly numbers = input(false, { transform: booleanAttribute });
  protected readonly t = inject(Language).texts;
  /** The word to light up: none as long as no enemy counts. */
  protected readonly rank = computed(() => {
    const xp = this.then() ?? this.now();
    return xp ? rankOf(this.fight(), xp) : null;
  });
  protected readonly parts = computed(() => {
    const fight = this.fight();
    const now = filledBy(fight, this.now());
    const then = filledBy(fight, this.then() ?? this.now());
    /** Measures how much of one part is filled. */
    const width = (filled: number, at: number) => WIDE * Math.max(0, Math.min(1, filled - at));
    return RANKS.slice(0, 3).map((rank, at) => {
      const x = at * STEP;
      return {
        rank,
        x,
        limit: fight.limits[at]!,
        now: width(now, at),
        then: width(then, at),
        shape: `M${x + 8} 0H${x + WIDE}V12L${x + 92} 20H${x}V8Z`,
      };
    });
  });
}
