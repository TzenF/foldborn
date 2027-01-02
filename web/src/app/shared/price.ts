import { Component, computed, inject, input, linkedSignal, output, untracked } from '@angular/core';
import { PRICE_METALS, WORTH, coinsOf } from '@rules/market';
import { MAX_COINS } from '@rules/sheet';
import { Language } from '../core/language';
import { NumberField } from './fields';

type Metal = (typeof PRICE_METALS)[number];
type Amounts = Readonly<Partial<Record<Metal, number | null>>>;

/** A price to write: one field per metal it is made of, gold when it is made of nothing yet. */
@Component({
  selector: 'app-price',
  imports: [NumberField],
  template: `
    @for (metal of metals(); track metal) {
      <label>
        <input
          decimal
          [attr.data-testid]="'price-' + metal"
          [attr.aria-label]="label() + ', ' + t().sheet.coins[metal]"
          [limits]="limits"
          [appNumber]="amounts()[metal] ?? null"
          [style.--digits]="digits(metal)"
          (appNumberChange)="write(metal, $event)"
        />
        <span aria-hidden="true">{{ t().sheet.coins[metal] }}</span>
      </label>
    }
  `,
  styles: `
    @use 'tokens' as *;

    :host,
    label {
      display: flex;
      align-items: center;
      gap: $space-2;
    }
    label {
      font-weight: 400;
    }
    input {
      width: calc(max(4, var(--digits)) * 1ch + #{$space-3} * 2); // all its digits in sight
      min-height: $control;
      padding: $space-2 $space-3;
      border: $line solid $color-soft;
      border-radius: 0;
      background: $color-black;
      text-align: right;
    }
  `,
  host: { role: 'group' },
})
export class PriceField {
  /** In copper pieces; nothing as long as nobody wrote it. */
  readonly price = input.required<number | null>();
  /** What it is the price of: the fields start again when it changes, and not while the reader is typing. */
  readonly of = input.required<string>();
  readonly label = input.required<string>();
  readonly priceChange = output<number | null>();
  protected readonly t = inject(Language).texts;
  protected readonly limits = [0, MAX_COINS] as const;
  protected readonly amounts = linkedSignal<string, Amounts>({
    source: this.of,
    computation: () => untracked(() => this.split()),
  });
  protected readonly metals = computed(() =>
    PRICE_METALS.filter((metal) => metal in this.amounts()),
  );

  /** Counts the digits of a field, which is as wide as what it holds. */
  protected digits(metal: Metal): number {
    return `${this.amounts()[metal] ?? ''}`.length;
  }

  /** Writes how many coins of one metal it costs. */
  protected write(metal: Metal, count: number | null): void {
    this.amounts.update((amounts) => ({ ...amounts, [metal]: count }));
    const written = this.metals().filter((one) => this.amounts()[one] != null);
    const price = written.reduce((sum, one) => sum + this.amounts()[one]! * WORTH[one], 0);
    this.priceChange.emit(written.length ? Math.round(price) : null);
  }

  /** Shares a price between its metals. */
  private split(): Amounts {
    const price = this.price();
    if (!price) return { gp: price };
    const coins = coinsOf(price);
    return Object.fromEntries(
      PRICE_METALS.filter((metal) => coins[metal]).map((metal) => [metal, coins[metal]]),
    );
  }
}
