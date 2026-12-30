import { Component, computed, inject, input } from '@angular/core';
import { type Bonus, MAX_BONUS, computed as workOut, correct, signed, valueOf } from '@rules/sheet';
import { Language } from '../../core/language';
import { NumberField } from '../../shared/fields';
import { HeroStore } from './hero-store';

/** The numbers that are read without a plus. */
const PLAIN: readonly Bonus[] = ['passive', 'spellDc'];

/** A number the sheet works out, that the reader can correct by typing another one. */
@Component({
  selector: 'app-bonus',
  imports: [NumberField],
  template: `<input
    class="quiet"
    late
    [class.corrected]="corrected()"
    [class.empty]="value() === null"
    [attr.data-testid]="bonus()"
    [attr.aria-label]="label()"
    [limits]="limits"
    [bonus]="!plain()"
    [appNumber]="value()"
    (appNumberChange)="correct($event)"
  />`,
  styles: `
    @use 'tokens' as *;
    :host {
      display: inline-block;
      width: 2.4em;
    }
    input {
      min-height: 2.5rem;
      padding: 0;
      text-align: var(--bonus-align, center);
      &:not(:hover, :focus) {
        border-bottom-color: transparent;
      }
    }
    .corrected {
      color: $color-hero;
    }
    .empty:not(:hover, :focus) {
      border-bottom-color: var(--bonus-empty, transparent);
    }
  `,
})
export class BonusField {
  readonly bonus = input.required<Bonus>();
  readonly label = input.required<string>();
  protected readonly limits = [-MAX_BONUS, MAX_BONUS] as const;
  private readonly store = inject(HeroStore);
  protected readonly value = computed(() => valueOf(this.store.sheet(), this.bonus()));
  protected readonly corrected = computed(() => this.bonus() in this.store.sheet().corrected);
  protected readonly plain = computed(() => PLAIN.includes(this.bonus()));

  /** Replaces the calculation, or goes back to it when the field is emptied. */
  protected correct(value: number | null): void {
    this.store.apply((sheet) => correct(sheet, this.bonus(), value));
  }
}

/** Says that a number was corrected by hand, and gives the calculation back when there is one. */
@Component({
  selector: 'app-corrected',
  template: `@if (bonus() in store.sheet().corrected && before()) {
    <button
      type="button"
      class="link"
      [attr.data-testid]="'back-' + bonus()"
      (click)="store.apply(back)"
    >
      {{ t().sheet.corrected(before()) }}
    </button>
  }`,
  styles: `
    @use 'tokens' as *;
    :host {
      display: block;
    }
    button {
      min-height: $control-sm;
      margin: $space-2 0;
      padding: $space-1 $space-3;
      color: $color-hero;
      font-size: $text-sm;
      line-height: 1.1;
    }
  `,
})
export class Corrected {
  readonly bonus = input.required<Bonus>();
  protected readonly t = inject(Language).texts;
  protected readonly store = inject(HeroStore);
  /** What the calculation says. */
  protected readonly before = computed(() => {
    const value = workOut(this.store.sheet(), this.bonus());
    return PLAIN.includes(this.bonus()) ? `${value ?? ''}` : signed(value);
  });
  protected readonly back = (sheet: Parameters<typeof correct>[0]) =>
    correct(sheet, this.bonus(), null);
}
