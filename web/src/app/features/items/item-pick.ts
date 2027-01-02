import {
  Component,
  ElementRef,
  booleanAttribute,
  computed,
  inject,
  input,
  linkedSignal,
  output,
  signal,
  viewChildren,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  type MagicItem,
  type Precision,
  RARITIES,
  kindName,
  raritiesOf,
  rarityName,
  rarityTitle,
  usualBase,
} from '@rules/magic';
import { MAGIC_KIND_NAMES } from '@rules/truth';
import { type Span, spansIn } from '@rules/words';
import { Language } from '../../core/language';
import { ItemIcon } from '../../shared/item-icon';
import { stepIn } from '../../shared/list-keys';
import { Marked } from '../search/marked';
import { ItemPut, type Put, type PutPlace } from './item-put';
import { ItemView } from './item-view';
import { ItemFilters } from './magic-items';

/** An item of the list, with what was typed found in its name or in the other one. */
interface Row {
  readonly item: MagicItem;
  readonly name: readonly Span[];
  readonly other: { readonly text: string; readonly spans: readonly Span[] } | null;
}

/** A list of magic items, the one being read, and where it goes. */
@Component({
  selector: 'app-item-pick',
  imports: [RouterLink, ItemIcon, ItemPut, ItemView, Marked],
  templateUrl: './item-pick.html',
  styleUrl: './item-pick.scss',
})
export class ItemPick {
  readonly items = input.required<readonly MagicItem[]>();
  /** Shows the items of the rules, which have filters. */
  readonly isReady = input(false, { transform: booleanAttribute });
  /** Everything is there: an empty list is really empty. */
  readonly isDone = input(true);
  readonly place = input.required<PutPlace>();
  /** The item to read first: the one that was just invented. */
  readonly first = input<string>();
  readonly busy = input(false);
  readonly failed = input(false);
  readonly taken = output<Put>();
  readonly removed = output<MagicItem>();
  private readonly language = inject(Language);
  protected readonly t = this.language.texts;
  protected readonly filters = inject(ItemFilters);
  protected readonly typed = signal('');
  private readonly picked = linkedSignal(() => this.first() ?? null);
  private readonly rows = viewChildren<ElementRef<HTMLButtonElement>>('row');
  /** The kinds, in the order of the reader's alphabet, and the rarities from the lowest to the highest. */
  protected readonly kinds = computed(() => {
    const code = this.language.code();
    return MAGIC_KIND_NAMES.map((id) => ({ id, name: kindName(id, code) })).sort((a, b) =>
      a.name.localeCompare(b.name, code),
    );
  });
  protected readonly rarities = computed(() =>
    RARITIES.map((id) => ({ id, name: rarityTitle(id, this.language.code()) })),
  );
  /** Every item that has what was typed in one of its names. */
  private readonly named = computed((): readonly Row[] =>
    this.items().flatMap((item): readonly Row[] => {
      const name = spansIn(item.name, this.typed());
      if (name) return [{ item, name, other: null }];
      const text = item.names.find((one) => one !== item.name) ?? '';
      const spans = spansIn(text, this.typed());
      return spans ? [{ item, name: [], other: { text, spans } }] : [];
    }),
  );
  protected readonly found = computed(() =>
    this.isReady() ? this.named().filter(({ item }) => this.isWanted(item)) : this.named(),
  );
  /** How many names the filters leave out, once something was typed. */
  protected readonly left = computed(() =>
    this.typed().trim() ? this.named().length - this.found().length : 0,
  );
  protected readonly shown = computed(
    () => (this.found().find(({ item }) => item.id === this.picked()) ?? this.found()[0])?.item,
  );
  /** Which one it is exactly: how strong, and made from what. */
  protected readonly precision = linkedSignal<MagicItem | undefined, Precision>({
    source: this.shown,
    computation: (item) => ({
      variant: item?.variants[0] ?? null,
      base: item ? usualBase(item) : null,
    }),
  });

  /** Reads an item. */
  protected pick({ id }: MagicItem): void {
    this.picked.set(id);
  }

  /** Says how rare an item is, when it does not depend on which one is chosen. */
  protected rarityOf(item: MagicItem): string {
    const all = raritiesOf(item);
    if (all.length > 1) return this.t().item.several;
    return all[0] ? rarityName(all[0], this.language.code(), item.kind) : '';
  }

  /** Takes the filters away: every kind, every rarity. */
  protected showAll(): void {
    this.filters.kind.set('');
    this.filters.rarity.set('');
  }

  /** Goes through the list with the arrow keys, from the search too. */
  protected step(event: KeyboardEvent): void {
    const found = this.found();
    const at = found.findIndex(({ item }) => item === this.shown());
    const next = stepIn(event, at, found.length);
    const row = next === null ? undefined : found[next];
    if (!row) return;
    this.pick(row.item);
    this.rows()[next!]?.nativeElement.focus();
  }

  /** Tells whether the filters let an item through. */
  private isWanted(item: MagicItem): boolean {
    const [kind, rarity] = [this.filters.kind(), this.filters.rarity()];
    return (!kind || item.kind === kind) && (!rarity || raritiesOf(item).some((r) => r === rarity));
  }
}
