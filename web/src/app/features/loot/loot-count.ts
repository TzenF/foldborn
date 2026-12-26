import { Component, inject, input, output } from '@angular/core';
import type { Loot } from '@rules/loot';
import { MAX_QUANTITY } from '@rules/sheet';
import { Language } from '../../core/language';
import { NumberField } from '../../shared/fields';

/** How many there are of something found: one less when it is used, one more, another number, or none at all. */
@Component({
  selector: 'app-loot-count',
  imports: [NumberField],
  template: `
    <span class="count">
      <button
        type="button"
        data-testid="one-less"
        [attr.aria-label]="t().loot.fewer(loot().name)"
        (click)="add(-1)"
      >
        −
      </button>
      <input
        data-testid="quantity"
        late
        [attr.aria-label]="t().loot.count(loot().name)"
        [limits]="limits"
        [appNumber]="loot().quantity"
        (appNumberChange)="write($event)"
      />
      <button
        type="button"
        data-testid="one-more"
        [attr.aria-label]="t().loot.more(loot().name)"
        [disabled]="loot().quantity >= limits[1]"
        (click)="add(1)"
      >
        +
      </button>
    </span>
    <button
      type="button"
      class="link"
      data-testid="remove"
      [attr.aria-label]="t().loot.removeItem(loot().name)"
      (click)="write(0)"
    >
      {{ t().loot.remove }}
    </button>
  `,
  styles: `
    @use 'tokens' as *;

    :host {
      display: flex;
      align-items: center;
      gap: $space-4;
    }
    .count {
      display: inline-flex;
      background: $color-black;
    }
    .count > * {
      width: $control;
      height: $control;
      padding: 0;
      border: 0;
      background: none;
      font: 400 #{$title-sm}/#{1} $font-title;
      text-align: center;
    }
    .count > button {
      background: $color-action;
      cursor: pointer;
      &:hover {
        background: $color-action-light;
      }
    }
  `,
})
export class LootCount {
  readonly loot = input.required<Loot>();
  /** Tells how to go from the number that is kept to the new one. */
  readonly changed = output<(quantity: number) => number>();
  protected readonly t = inject(Language).texts;
  protected readonly limits = [0, MAX_QUANTITY] as const;

  /** Adds some, or takes some away. */
  protected add(more: number): void {
    this.changed.emit((quantity) => quantity + more);
  }

  /** Writes a number; an empty field changes nothing. */
  protected write(number: number | null): void {
    if (number !== null) this.changed.emit(() => number);
  }
}
