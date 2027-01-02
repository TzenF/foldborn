import { Injectable, computed, inject, signal } from '@angular/core';
import type { Campaign } from '@rules/campaign';
import { isOffered } from '@rules/choices';
import { type MagicItem, type ReadyMagic, ownMagic, readyMagic } from '@rules/magic';
import { Language } from '../../core/language';

/** What the filters of the list were set to: they stay from one item to the next. */
@Injectable({ providedIn: 'root' })
export class ItemFilters {
  /** Empty for every kind, and for every rarity. */
  readonly kind = signal('');
  readonly rarity = signal('');
}

/** The magic items to choose from: those of the rules, too heavy to come with a page, and the reader's own. */
@Injectable({ providedIn: 'root' })
export class MagicItems {
  private readonly language = inject(Language);
  private readonly list = signal<readonly ReadyMagic[]>([]);
  readonly isThere = computed(() => this.list().length > 0);
  readonly ready = computed(() => this.inOrder(readyMagic(this.list(), this.language.code())));

  /** Over once the items of the rules are there; without them, the rest goes on. */
  readonly loaded = import('@rules/magic-list').then(
    ({ MAGIC }) => this.list.set(MAGIC),
    () => undefined,
  );

  /** Lists what the reader invented, as far as this campaign offers it. */
  mine({ choices, hidden }: Pick<Campaign, 'choices' | 'hidden'>): MagicItem[] {
    const own = choices.flatMap((choice) =>
      choice.kind === 'item' && isOffered({ id: choice.id, own: true }, hidden)
        ? [ownMagic(choice.id, choice.content, this.language.code())]
        : [],
    );
    return this.inOrder(own);
  }

  /** Puts items in the order of the reader's alphabet. */
  private inOrder(items: readonly MagicItem[]): MagicItem[] {
    return [...items].sort((a, b) => a.name.localeCompare(b.name, this.language.code()));
  }
}
