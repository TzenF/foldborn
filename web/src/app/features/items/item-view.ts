import { Component, computed, inject, input, model, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { type MagicItem, type Precision, kindName, preciseName, rarityName } from '@rules/magic';
import { glued } from '../../core/french';
import { Language } from '../../core/language';
import { sayPrice } from '../../core/money';
import { ItemIcon } from '../../shared/item-icon';

/** Everything about a magic item, to read before choosing it, and which one it is exactly. */
@Component({
  selector: 'app-item-view',
  imports: [RouterLink, ItemIcon],
  templateUrl: './item-view.html',
  styleUrl: './item-view.scss',
})
export class ItemView {
  readonly item = input.required<MagicItem>();
  readonly precision = model.required<Precision>();
  /** Deletes something the reader invented. */
  readonly removed = output();
  private readonly language = inject(Language);
  protected readonly t = this.language.texts;
  protected readonly at = computed(() => (this.language.code() === 'en' ? 0 : 1));
  protected readonly name = computed(() =>
    preciseName(this.item(), this.precision(), this.language.code()),
  );
  /** What it is: « Objet merveilleux, peu courant ». */
  protected readonly about = computed(() => {
    const code = this.language.code();
    const { kind, rarity } = this.item();
    const how = this.precision().variant?.rarity ?? rarity;
    return [kindName(kind, code), how && rarityName(how, code, kind)].filter(Boolean).join(', ');
  });
  protected readonly numbers = computed(() => {
    const words = this.t().item;
    const { attunement, once, own, price } = this.item();
    const { variant, base } = this.precision();
    const advised = variant ? variant.price : price;
    // A weapon or an armor costs its own price too.
    const more = base && !once && !own ? base.price : 0;
    return [
      {
        name: words.price,
        value: advised === null ? words.noPrice : sayPrice(advised + more, this.language),
      },
      { name: words.attunes, value: attunement ? words.yes : words.no },
      { name: words.once, value: once ? words.yes : words.no },
    ];
  });
  protected readonly does = computed(() =>
    glued(this.precision().variant?.about ?? this.item().about),
  );
  /** The question to ask about what it is made from. */
  protected readonly baseQuestion = computed(() => {
    const words = this.t().item;
    const { kind } = this.item();
    return kind === 'weapon' || kind === 'armor' ? words.bases[kind] : words.bases.other;
  });

  /** Chooses how strong it is. */
  protected setVariant(event: Event): void {
    const { selectedIndex } = event.target as HTMLSelectElement;
    const variant = this.item().variants[selectedIndex] ?? null;
    this.precision.update((precision) => ({ ...precision, variant }));
  }

  /** Chooses what it is made from. */
  protected setBase(event: Event): void {
    const { selectedIndex } = event.target as HTMLSelectElement;
    const base = this.item().bases[selectedIndex] ?? null;
    this.precision.update((precision) => ({ ...precision, base }));
  }
}
