import {
  Component,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { MAX_NAME } from '@rules/campaign';
import type { OwnChoice } from '@rules/choices';
import { EMPTY_MAGIC, type MagicContent, type MagicItem } from '@rules/magic';
import { Language } from '../../core/language';
import { isSame } from '../../core/same';
import { Source } from '../../shared/source';
import { OwnStore } from '../choices/own-store';
import { ItemInvent } from './item-invent';
import { ItemPick } from './item-pick';
import type { Put, PutPlace } from './item-put';
import { MagicItems } from './magic-items';

/** Where a magic item comes from: the rules, what the reader invented, or nowhere yet. */
const TABS = ['ready', 'mine', 'invent'] as const;
type Tab = (typeof TABS)[number];

/** Chooses a magic item or invents one, for the loot or for a shop. The page around it gives the campaign. */
@Component({
  selector: 'app-item-chooser',
  imports: [RouterLink, ItemInvent, ItemPick, Source],
  templateUrl: './item-chooser.html',
  styleUrl: './item-chooser.scss',
})
export class ItemChooser {
  readonly place = input.required<PutPlace>();
  /** What the item is for, in words. */
  readonly about = input.required<string>();
  /** What the address says: the tab, the name searched in vain, and the reader's item being corrected or just kept. */
  readonly tab = input<string>();
  readonly name = input<string>();
  readonly item = input<string>();
  readonly busy = input(false);
  readonly failed = input(false);
  readonly taken = output<Put>();
  protected readonly t = inject(Language).texts;
  protected readonly store = inject(OwnStore);
  protected readonly magic = inject(MagicItems);
  /** A campaign that leaves the free rules out only offers what the reader invented. */
  protected readonly hasRules = computed(() => !this.store.hidden().includes('items'));
  protected readonly tabs = computed(() =>
    TABS.filter((tab) => tab !== 'ready' || this.hasRules()),
  );
  protected readonly on = computed<Tab>(
    () => this.tabs().find((tab) => tab === this.tab()) ?? this.tabs()[0]!,
  );
  protected readonly mine = computed(() => {
    const campaign = this.store.campaign.value();
    return campaign ? this.magic.mine(campaign) : [];
  });
  /** The one being corrected. */
  protected readonly old = computed(() => {
    const old = this.store.own().find(({ id }) => id === this.item());
    return old?.kind === 'item' ? old : null;
  });
  protected readonly title = computed(() => {
    const words = this.t().item;
    if (this.on() !== 'invent') return words.choose;
    const old = this.old();
    return old ? words.correctTitle(old.content.name) : words.inventTitle;
  });
  /** What is being written, kept while the reader looks at another tab. */
  protected readonly draft = signal<MagicContent>(EMPTY_MAGIC);
  /** What was just deleted, to undo it. */
  protected readonly removed = signal<(OwnChoice & { readonly kind: 'item' }) | null>(null);
  protected readonly isKeeping = signal(false);
  private readonly router = inject(Router);
  /** The form as it was when it opened: anything else would be lost by leaving. */
  private before: MagicContent = EMPTY_MAGIC;

  /** Opens the form on the item of the address, or on the name that was searched in vain. */
  constructor() {
    effect(() => {
      if (this.on() !== 'invent') return;
      const old = this.old();
      const name = this.name()?.slice(0, MAX_NAME);
      untracked(() => {
        if (old) this.start(old.content);
        else if (name) this.start(EMPTY_MAGIC, { ...EMPTY_MAGIC, name });
        else if (!this.isNew) this.start(EMPTY_MAGIC);
        this.isNew = !old;
      });
    });
  }

  /** How many items a tab holds. */
  protected countOf(tab: Tab): number {
    return tab === 'ready' ? this.magic.ready().length : this.mine().length;
  }

  /** Keeps what was written, then shows it among the reader's items, ready to be put somewhere. */
  protected async keep(): Promise<void> {
    if (this.isKeeping()) return;
    const content = { ...this.draft(), name: this.draft().name.trim() };
    this.isKeeping.set(true);
    const kept = await this.store.keep({ kind: 'item', content }, this.old()?.id);
    this.isKeeping.set(false);
    if (!kept) return;
    this.start(EMPTY_MAGIC);
    await this.router.navigate([], {
      queryParams: { tab: 'mine', item: kept.id, name: null },
      queryParamsHandling: 'merge',
    });
  }

  /** Deletes an item of the reader. */
  protected async remove({ id }: MagicItem): Promise<void> {
    const choice = this.store.own().find((one) => one.id === id);
    if (choice?.kind === 'item' && (await this.store.drop(choice))) this.removed.set(choice);
  }

  /** Puts back what was just deleted. */
  protected async undo({ content }: OwnChoice & { readonly kind: 'item' }): Promise<void> {
    if (await this.store.keep({ kind: 'item', content })) this.removed.set(null);
  }

  /** Lets the reader leave once what they wrote is kept, or if they accept to lose it. */
  canLeave(): boolean {
    return isSame(this.draft(), this.before) || window.confirm(this.t().leaveUnsaved);
  }

  /** The form was last opened for a new item: looking at another tab then keeps what is in it. */
  private isNew = true;

  /** Fills in the form. */
  private start(before: MagicContent, draft = before): void {
    this.before = before;
    this.draft.set(draft);
  }
}
