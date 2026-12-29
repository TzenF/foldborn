import {
  Component,
  ElementRef,
  computed,
  inject,
  signal,
  viewChild,
  viewChildren,
} from '@angular/core';
import { MAX_HIDES } from '@rules/loot';
import {
  COINS,
  type Coin,
  MAX_COINS,
  MAX_QUANTITY,
  addLine,
  removeLine,
  totalWeight,
} from '@rules/sheet';
import { Language } from '../../../core/language';
import { cursor } from '../../../shared/cursor';
import { NumberField, TextField } from '../../../shared/fields';
import { HeroStore } from '../hero-store';

/** What the character carries: objects, coins and their weight. */
@Component({
  selector: 'app-equipment',
  imports: [NumberField, TextField],
  template: `
    <h2>{{ t().sheet.equipment }}</h2>
    @for (item of store.sheet().items; track $index) {
      <div class="line" data-testid="item">
        <input
          class="quiet"
          [attr.aria-label]="t().sheet.quantity"
          [limits]="quantities"
          [appNumber]="item.quantity"
          (appNumberChange)="store.setLine('items', $index, { quantity: $event })"
        />
        <input
          #name
          class="quiet"
          [class.magic]="item.magic"
          [placeholder]="t().sheet.item"
          [attr.aria-label]="t().sheet.item"
          [appText]="item.name"
          (appTextChange)="store.setLine('items', $index, { name: $event })"
        />
        <span class="weight">
          <input
            class="quiet"
            decimal
            [attr.aria-label]="t().sheet.weight"
            [limits]="quantities"
            [appNumber]="item.weight"
            (appNumberChange)="store.setLine('items', $index, { weight: $event })"
          />
          kg
        </span>
        <button
          type="button"
          class="link"
          [attr.aria-pressed]="item.magic"
          (click)="store.setLine('items', $index, { magic: !item.magic })"
        >
          {{ t().sheet.magic }}
        </button>
        <button
          type="button"
          class="link secret"
          data-testid="secret"
          [title]="t().fight.secretHelp"
          [attr.aria-pressed]="item.secret"
          (click)="store.setLine('items', $index, { secret: !item.secret })"
        >
          {{ t().fight.secret }}
        </button>
        <button
          type="button"
          class="link remove"
          [attr.aria-label]="t().sheet.removeLine(item.name)"
          (click)="remove($index)"
        >
          ×
        </button>
        @if (item.hides || item.magic || item.secret || written() === $index) {
          <input
            class="quiet hides"
            data-testid="item-hides"
            [max]="longest"
            [placeholder]="t().sheet.hides"
            [attr.aria-label]="t().sheet.hides"
            [appText]="item.hides"
            (appTextChange)="store.setLine('items', $index, { hides: $event })"
            (focus)="written.set($index)"
            (blur)="written.set(null)"
          />
        }
      </div>
    }
    <button #adder type="button" class="button" data-testid="add-item" (click)="add()">
      {{ t().sheet.addItem }}
    </button>
    <div class="coins">
      @for (coin of coins; track coin) {
        <label>
          <input
            class="quiet"
            [limits]="purse"
            [appNumber]="store.sheet().coins[coin]"
            (appNumberChange)="setCoins(coin, $event)"
          />
          {{ t().sheet.coins[coin] }}
        </label>
      }
      <p data-testid="weight">
        <strong>{{ weight() }} kg</strong>{{ t().sheet.totalWeight }}
      </p>
    </div>
  `,
  styleUrl: './equipment.scss',
})
export class Equipment {
  protected readonly t = inject(Language).texts;
  protected readonly store = inject(HeroStore);
  protected readonly coins = COINS;
  protected readonly quantities = [0, MAX_QUANTITY] as const;
  protected readonly purse = [0, MAX_COINS] as const;
  protected readonly longest = MAX_HIDES;
  /** The line whose secret is being written: it stays there even once emptied. */
  protected readonly written = signal<number | null>(null);
  protected readonly weight = computed(() => totalWeight(this.store.sheet()));

  private readonly names = viewChildren<ElementRef<HTMLElement>>('name');
  private readonly adder = viewChild<ElementRef<HTMLElement>>('adder');
  private readonly cursorTo = cursor();

  /** Adds an empty line. */
  protected add(): void {
    this.store.apply((sheet) => addLine(sheet, 'items'));
    this.cursorTo(() => this.names().at(-1));
  }

  /** Removes an item. */
  protected remove(at: number): void {
    this.store.apply((sheet) => removeLine(sheet, 'items', at));
    this.cursorTo(this.adder);
  }

  /** Changes how many coins of one metal there are. */
  protected setCoins(coin: Coin, count: number | null): void {
    this.store.set({ coins: { ...this.store.sheet().coins, [coin]: count } });
  }
}
