import { Component, computed, input, output } from '@angular/core';

/** The sign of a training: nothing, a disc for proficient, a diamond for expertise. */
@Component({
  selector: 'app-training',
  template: `<svg viewBox="0 0 20 20" aria-hidden="true">
    @switch (level()) {
      @case (0) {
        <circle cx="10" cy="10" r="6" class="empty" />
      }
      @case (1) {
        <circle cx="10" cy="10" r="7" />
      }
      @case (2) {
        <path d="M10 0L20 10L10 20L0 10Z" />
      }
    }
  </svg>`,
  styles: `
    @use 'tokens' as *;
    svg {
      display: block;
      width: 1.25rem;
      fill: $color-hero;
    }
    .empty {
      fill: none;
      stroke: currentColor;
      stroke-width: 2;
    }
  `,
})
export class Training {
  readonly level = input.required<0 | 1 | 2>();
}

/** A row of diamonds to fill and empty with a click: spell slots, death saves. */
@Component({
  selector: 'app-pips',
  host: { '[class.small]': 'small()' },
  template: `@for (full of pips(); track $index) {
    <button
      type="button"
      data-testid="pip"
      [attr.aria-label]="label() + ' ' + ($index + 1)"
      [attr.aria-pressed]="full"
      (click)="changed.emit(full ? -1 : 1)"
    >
      <svg viewBox="0 0 46 46" aria-hidden="true">
        <path d="M23 5L41 23L23 41L5 23Z" stroke-width="3" />
      </svg>
    </button>
  }`,
  styles: `
    @use 'tokens' as *;
    :host {
      display: inline-flex;
    }
    button {
      width: 2.5rem;
      min-height: 2.75rem;
      padding: 0;
      border: 0;
      background: none;
      cursor: pointer;
    }
    svg {
      display: block;
      fill: $color-black;
      stroke: $color-hero;
    }
    [aria-pressed='true'] svg {
      fill: $color-hero;
    }
    :host(.small) {
      flex-wrap: wrap;
      button {
        width: 1.875rem;
        min-height: $control-sm;
      }
      svg {
        width: 1.625rem;
        margin: auto;
      }
    }
  `,
})
export class Pips {
  readonly count = input.required<number>();
  readonly full = input.required<number>();
  readonly label = input.required<string>();
  /** Beside a title, in a narrow panel. */
  readonly small = input(false);
  /** One more, or one less. */
  readonly changed = output<1 | -1>();
  protected readonly pips = computed(() =>
    Array.from({ length: this.count() }, (_, index) => index < this.full()),
  );
}

/** The same diamonds, only to look at: how many are left out of how many. */
@Component({
  selector: 'app-few-pips',
  host: { 'aria-hidden': 'true' },
  template: `@for (isFull of pips(); track $index) {
    <svg viewBox="0 0 46 46" [class.full]="isFull"><path d="M23 5L41 23L23 41L5 23Z" /></svg>
  }`,
  styles: `
    @use 'tokens' as *;
    :host {
      display: inline-flex;
      flex-wrap: wrap;
      justify-content: center;
      gap: 3px;
    }
    svg {
      width: 0.9375rem;
      fill: $color-black;
      stroke: $color-hero;
      stroke-width: 5;
    }
    .full {
      fill: $color-hero;
    }
  `,
})
export class FewPips {
  readonly count = input.required<number>();
  readonly full = input.required<number>();
  protected readonly pips = computed(() =>
    Array.from({ length: this.count() }, (_, index) => index < this.full()),
  );
}
