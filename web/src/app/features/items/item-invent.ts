import { Component, computed, inject, input, model, output, signal } from '@angular/core';
import { MAX_NAME } from '@rules/campaign';
import { plain } from '@rules/choices';
import { MAX_HIDES } from '@rules/loot';
import {
  type MagicContent,
  type MagicItem,
  RARITIES,
  type Rarity,
  advisedPrice,
  kindName,
  preciseName,
  rarityName,
  rarityTitle,
} from '@rules/magic';
import { MAGIC_KIND_NAMES, MAX_ABOUT, type MagicKind } from '@rules/truth';
import { Language } from '../../core/language';
import { TextField } from '../../shared/fields';
import { ItemIcon } from '../../shared/item-icon';
import { PriceField } from '../../shared/price';

/** The form that invents a magic item, or corrects one: only its name is needed. */
@Component({
  selector: 'app-item-invent',
  imports: [ItemIcon, PriceField, TextField],
  templateUrl: './item-invent.html',
  styleUrl: './item-invent.scss',
})
export class ItemInvent {
  readonly content = model.required<MagicContent>();
  /** The item being corrected; empty for a new one. */
  readonly id = input('');
  /** The items of the rules it can start from, when the campaign offers them. */
  readonly starts = input<readonly MagicItem[]>([]);
  readonly busy = input(false);
  readonly failed = input(false);
  readonly kept = output();
  private readonly language = inject(Language);
  protected readonly t = this.language.texts;
  protected readonly limits = { name: MAX_NAME, about: MAX_ABOUT, hides: MAX_HIDES };
  protected readonly kinds = computed(() => {
    const code = this.language.code();
    return MAGIC_KIND_NAMES.map((id) => ({ id, name: kindName(id, code) })).sort((a, b) =>
      a.name.localeCompare(b.name, code),
    );
  });
  protected readonly rarities = computed(() =>
    RARITIES.map((id) => ({
      id,
      name: rarityTitle(id, this.language.code(), this.content().kind),
    })),
  );
  /** What it is: « Objet merveilleux, rare ». */
  protected readonly about = computed(() => {
    const code = this.language.code();
    const { kind, rarity } = this.content();
    return [kindName(kind, code), rarity && rarityName(rarity, code, kind)]
      .filter(Boolean)
      .join(', ');
  });
  /** The field that looks for an item of the rules is open. */
  protected readonly isStarting = signal(false);
  /** What was typed there and is no item of the rules. */
  protected readonly unknown = signal('');
  /** Counts the prices written from elsewhere than their own field, which then starts again. */
  protected readonly round = signal(0);

  /** Changes a part of the item. */
  protected set(part: Partial<MagicContent>): void {
    this.content.update((content) => ({ ...content, ...part }));
  }

  /** Changes the kind. */
  protected setKind(event: Event): void {
    this.set({ kind: (event.target as HTMLSelectElement).value as MagicKind });
  }

  /** Changes the rarity, and the price with it as long as it is the one of the rules. */
  protected setRarity(event: Event): void {
    const rarity = (event.target as HTMLSelectElement).value as Rarity | '';
    this.advise({ rarity: rarity || null });
  }

  /** Says whether it serves only once: it is then worth half as much. */
  protected setOnce(once: boolean): void {
    this.advise({ once });
  }

  /** Fills in the form from an item of the rules, as a copy; a name already written stays. */
  protected startFrom(event: Event, typed: string): void {
    event.preventDefault();
    const wanted = plain(typed);
    if (!wanted) return;
    const item = this.starts().find(({ names }) => names.some((name) => plain(name) === wanted));
    if (!item) {
      this.unknown.set(typed.trim());
      return;
    }
    const variant = item.variants[0] ?? null;
    this.content.update(({ name }) => ({
      name: (name.trim() || preciseName(item, { variant, base: null }, this.language.code())).slice(
        0,
        MAX_NAME,
      ),
      kind: item.kind,
      rarity: variant?.rarity ?? item.rarity,
      price: variant ? variant.price : item.price,
      about: variant?.about ?? item.about,
      hides: item.hides,
      attunement: item.attunement,
      once: item.once,
    }));
    this.round.update((round) => round + 1);
    this.unknown.set('');
    this.isStarting.set(false);
  }

  /** Keeps the item. */
  protected keep(event: Event): void {
    event.preventDefault();
    if (this.content().name.trim()) this.kept.emit();
  }

  /** Changes what the price depends on, and the price too unless the reader wrote another one. */
  private advise(part: Partial<Pick<MagicContent, 'rarity' | 'once'>>): void {
    const before = this.content();
    const after = { ...before, ...part };
    const isAdvised =
      before.price === null || before.price === advisedPrice(before.rarity, before.once);
    if (isAdvised) this.round.update((round) => round + 1);
    this.content.set({
      ...after,
      price: isAdvised ? advisedPrice(after.rarity, after.once) : before.price,
    });
  }
}
