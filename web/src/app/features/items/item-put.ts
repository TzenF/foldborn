import { Component, computed, inject, input, linkedSignal, output } from '@angular/core';
import { MAX_WORDS } from '@rules/campaign';
import { type MagicItem, type Precision, preciseName, truthOf, unknownName } from '@rules/magic';
import type { Loot } from '@rules/loot';
import type { Truth } from '@rules/truth';
import { Language } from '../../core/language';

/** Where a chosen item goes. */
export type PutPlace = 'loot' | 'shop';
/** A chosen item, ready to go there. */
export type Put = Pick<Loot, 'hides'> & { readonly truth: Truth };

/** Beside the item chosen: whether the players know what it is, and the button that puts it where it goes. */
@Component({
  selector: 'app-item-put',
  template: `
    @let words = t().item;
    <h2>{{ place() === 'loot' ? words.inLoot : words.inShop }}</h2>
    <fieldset>
      <legend>{{ words.doTheyKnow }}</legend>
      <div class="way" [class.on]="!known()">
        <label>
          <input
            type="radio"
            name="known"
            data-testid="unknown"
            [checked]="!known()"
            (change)="known.set(false)"
          />
          <strong>{{ words.notYet }}</strong>
          <span class="soft">{{ words.theyRead }}</span>
        </label>
        <input
          type="text"
          class="seen"
          autocomplete="off"
          data-testid="seen"
          [attr.aria-label]="words.theyReadField"
          [maxLength]="longest"
          [value]="seen()"
          (input)="seen.set($any($event.target).value); known.set(false)"
        />
      </div>
      <div class="way" [class.on]="known()">
        <label>
          <input
            type="radio"
            name="known"
            data-testid="known"
            [checked]="known()"
            (change)="known.set(true)"
          />
          <strong>{{ words.known }}</strong>
          <span class="soft">{{ words.theyReadName(name()) }}</span>
        </label>
      </div>
    </fieldset>
    @if (failed()) {
      <p class="error" role="alert">{{ words.failed }}</p>
    }
    <button
      type="button"
      class="button button-main"
      data-testid="put"
      [disabled]="busy()"
      (click)="take()"
    >
      {{ place() === 'loot' ? words.putInLoot : words.putInShop }}
    </button>
    @if (!known()) {
      <p class="soft">{{ words.revealLater }}</p>
    }
  `,
  styleUrl: './item-put.scss',
})
export class ItemPut {
  readonly item = input.required<MagicItem>();
  readonly precision = input.required<Precision>();
  readonly place = input.required<PutPlace>();
  readonly busy = input(false);
  readonly failed = input(false);
  readonly taken = output<Put>();
  private readonly language = inject(Language);
  protected readonly t = this.language.texts;
  protected readonly longest = MAX_WORDS;
  /** Everyone recognizes a potion, and a merchant knows what they sell; but not what passes for something else. */
  protected readonly known = linkedSignal(
    () => !this.item().lies && (this.place() === 'shop' || this.item().kind === 'potion'),
  );
  protected readonly seen = linkedSignal(() =>
    unknownName(this.item(), this.precision(), this.language.code()),
  );
  protected readonly name = computed(() =>
    preciseName(this.item(), this.precision(), this.language.code()),
  );

  /** Puts the item where it goes, under the name that the players read. */
  protected take(): void {
    const code = this.language.code();
    const [item, precision] = [this.item(), this.precision()];
    const seen = this.seen().trim() || unknownName(item, precision, code);
    const truth = truthOf(item, precision, code, { seen, revealed: this.known() });
    this.taken.emit({ truth, hides: item.hides });
  }
}
