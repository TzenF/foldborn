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
import { MAX_ATTUNED, attunedOn, renamed, reveal } from '@rules/truth';
import { Language } from '../../../core/language';
import { cursor } from '../../../shared/cursor';
import { NumberField, TextField } from '../../../shared/fields';
import { ItemFacts } from '../../../shared/item-facts';
import { HeroStore } from '../hero-store';

/** What the character carries: objects, coins and their weight. */
@Component({
  selector: 'app-equipment',
  imports: [ItemFacts, NumberField, TextField],
  template: `
    <div class="title">
      <h2>{{ t().sheet.equipment }}</h2>
      @if (needsAttunement()) {
        <span class="soft" data-testid="attuned-count">{{
          t().item.attunedCount(attuned(), most)
        }}</span>
      }
    </div>
    @if (attuned() > most) {
      <p class="soft" role="status" data-testid="too-many">{{ t().item.tooMany(most) }}</p>
    }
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
          data-testid="item-name"
          [title]="item.name"
          [class.magic]="item.magic"
          [placeholder]="t().sheet.item"
          [attr.aria-label]="t().sheet.item"
          [appText]="item.name"
          (appTextChange)="store.setLine('items', $index, renamed(item, $event))"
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
        @if (item.truth; as truth) {
          @if (truth.about || truth.attunement || !truth.revealed) {
            <div class="does">
              <app-item-facts isEdited [line]="item" />
              @if (!truth.revealed) {
                <button
                  type="button"
                  class="button"
                  data-testid="reveal"
                  [attr.aria-label]="t().item.revealIt(item.name)"
                  (click)="reveal($index, true)"
                >
                  {{ t().item.revealShort }}
                </button>
              }
              @if (truth.attunement) {
                <button
                  type="button"
                  class="link"
                  data-testid="attune"
                  [attr.aria-pressed]="!!item.attuned"
                  [attr.aria-label]="t().item.attuneTo(item.name)"
                  (click)="store.setLine('items', $index, { attuned: !item.attuned })"
                >
                  {{ item.attuned ? t().item.attuned : t().item.attune }}
                </button>
              }
            </div>
          }
          @if (revealed() === $index && truth.revealed) {
            <p class="does" role="status" data-testid="revealed">
              {{ t().item.revealed(truth.seen, truth.name) }}
              <button
                type="button"
                class="link"
                data-testid="undo-reveal"
                (click)="reveal($index, false)"
              >
                {{ t().item.undo }}
              </button>
            </p>
          }
        }
        @if (item.hides || item.secret || (item.magic && !item.truth) || written() === $index) {
          <textarea
            class="quiet hides"
            rows="1"
            data-testid="item-hides"
            [max]="longest"
            [placeholder]="t().sheet.hides"
            [attr.aria-label]="t().sheet.hides"
            [appText]="item.hides"
            (appTextChange)="store.setLine('items', $index, { hides: $event })"
            (focus)="written.set($index)"
            (blur)="written.set(null)"
          ></textarea>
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
  protected readonly most = MAX_ATTUNED;
  protected readonly renamed = renamed;
  protected readonly attuned = computed(() => attunedOn(this.store.sheet()));
  protected readonly needsAttunement = computed(() =>
    this.store.sheet().items.some(({ truth, attuned }) => truth?.attunement || attuned),
  );
  /** The line whose real name the players have just learned. */
  protected readonly revealed = signal<number | null>(null);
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

  /** Gives the players the real name of an item, or hides it again. */
  protected reveal(at: number, isKnown: boolean): void {
    const item = this.store.sheet().items[at];
    if (!item) return;
    this.store.setLine('items', at, reveal(item, isKnown));
    this.revealed.set(isKnown ? at : null);
  }

  /** Removes an item. */
  protected remove(at: number): void {
    this.revealed.set(null);
    this.store.apply((sheet) => removeLine(sheet, 'items', at));
    this.cursorTo(this.adder);
  }

  /** Changes how many coins of one metal there are. */
  protected setCoins(coin: Coin, count: number | null): void {
    this.store.set({ coins: { ...this.store.sheet().coins, [coin]: count } });
  }
}
