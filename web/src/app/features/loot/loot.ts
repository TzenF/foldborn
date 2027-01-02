import { NgTemplateOutlet } from '@angular/common';
import {
  Component,
  ElementRef,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
  viewChild,
  viewChildren,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { type Campaign, MAX_WORDS } from '@rules/campaign';
import { drawingOf } from '@rules/drawings';
import { type Loot, MAX_HIDES, type Treasure } from '@rules/loot';
import { MAX_QUANTITY } from '@rules/sheet';
import { isUnknown } from '@rules/truth';
import { Api } from '../../core/api';
import { FoundPlace } from '../../core/found-place';
import { Language } from '../../core/language';
import { Loaded } from '../../core/loaded';
import { CreatureToken } from '../../shared/creature-token';
import { cursor } from '../../shared/cursor';
import { ItemFacts } from '../../shared/item-facts';
import { ItemIcon } from '../../shared/item-icon';
import { Place } from '../../shared/place';
import { Problem } from '../../shared/problem';
import { WayBack } from '../../shared/way-back';
import { pictureOf } from '../../shared/worlds';
import { CampaignBar } from '../campaign/campaign-bar';
import { ShopsPanel } from '../shops/shops-panel';
import { LootCount } from './loot-count';
import { NoteLoot } from './note-loot';
import { PurseView } from './purse';

/** What the group found and nobody carries yet, what was given, and the money they share. */
@Component({
  selector: 'app-loot',
  imports: [
    NgTemplateOutlet,
    RouterLink,
    CampaignBar,
    CreatureToken,
    ItemFacts,
    ItemIcon,
    LootCount,
    NoteLoot,
    Place,
    Problem,
    PurseView,
    ShopsPanel,
    WayBack,
  ],
  templateUrl: './loot.html',
  styleUrl: './loot.scss',
  host: { '[attr.data-world]': 'campaign.value()?.world' },
})
export class LootPage {
  readonly id = input.required<string>();
  /** The map, or the fight, that the reader left to look something up here. */
  readonly map = input<string>();
  readonly fight = input<string>();
  readonly pawn = input<string>();
  protected readonly t = inject(Language).texts;
  /** Where the pages opened from here must lead back. */
  protected readonly from = computed(() => ({
    map: this.map(),
    fight: this.fight(),
    pawn: this.pawn(),
  }));
  protected readonly pictureOf = pictureOf;
  protected readonly drawingOf = drawingOf;
  protected readonly isUnknown = isUnknown;
  protected readonly limits = { name: MAX_WORDS, hides: MAX_HIDES };
  protected readonly campaign = new Loaded<Campaign>();
  protected readonly heroes = computed(() =>
    (this.campaign.value()?.creatures ?? []).filter(({ side }) => side === 'hero'),
  );
  protected readonly waiting = computed(() =>
    (this.campaign.value()?.loot ?? []).filter(({ heroId }) => !heroId),
  );
  /** What was given, the latest found first. What someone in the trash carries comes back with them. */
  protected readonly given = computed(() =>
    (this.campaign.value()?.loot ?? [])
      .flatMap((loot) => {
        const hero = this.heroes().find(({ id }) => id === loot.heroId);
        return hero ? [{ loot, hero }] : [];
      })
      .reverse(),
  );
  /** The item being corrected. */
  protected readonly corrected = signal<string | null>(null);
  /** The item that is given all at once, when there are several. */
  protected readonly wholeLot = signal<string | null>(null);
  /** What was just taken out of the loot, to undo it. */
  protected readonly removed = signal<Loot | null>(null);
  /** What the players have just learned the name of, as it was before. */
  protected readonly revealed = signal<Loot | null>(null);
  /** What was just put here from the list of the magic items. */
  protected readonly added = signal('');
  protected readonly hasFailed = signal(false);
  private readonly field = viewChild<ElementRef<HTMLElement>>('name');
  private readonly correctors = viewChildren<ElementRef<HTMLElement>>('corrector');
  private readonly cursorTo = cursor();
  private readonly api = inject(Api);
  /** The change being saved: the next one waits, so that the last answer is always the latest. */
  private last: Promise<unknown> = Promise.resolve();

  /** Reads the campaign each time the address names another one. */
  constructor() {
    const { added } = inject(FoundPlace);
    this.added.set(added() ?? '');
    added.set(null);
    effect(() => {
      this.id();
      untracked(() => void this.load());
    });
  }

  /** Reads the campaign. */
  protected load(): Promise<void> {
    return this.campaign.load(() => this.api.campaign(this.id()));
  }

  /** Shows the treasure as it was just saved. */
  protected show(treasure: Treasure): void {
    this.campaign.value.update((campaign) => campaign && { ...campaign, ...treasure });
  }

  /** Asks the server for a change once the last one is over, and tells whether it was kept. */
  protected readonly act = (change: (api: Api) => Promise<Treasure>): Promise<boolean> => {
    const done = this.last.then(async () => {
      try {
        this.show(await change(this.api));
        this.hasFailed.set(false);
        this.added.set(''); // it may no longer be true
        return true;
      } catch {
        this.hasFailed.set(true);
        return false;
      }
    });
    this.last = done;
    return done;
  };

  /** Puts one of these on the sheet of a character, or all of them. */
  protected give({ id, quantity }: Loot, heroId: string): void {
    const count = this.wholeLot() === id ? quantity : 1;
    this.wholeLot.set(null);
    void this.act((api) => api.giveLoot(id, heroId, count));
  }

  /** Takes an item back from who carries it. */
  protected takeBack({ id }: Loot): void {
    void this.act((api) => api.takeLootBack(id));
  }

  /** Changes how many there are, from what is there once the last change is over: two quick clicks count twice. */
  protected async count({ id }: Loot, next: (quantity: number) => number): Promise<void> {
    let before: Loot | undefined;
    let quantity = 0;
    const isDone = await this.act(async (api) => {
      before = this.campaign.value()?.loot.find((one) => one.id === id);
      if (!before) return this.campaign.value()!;
      quantity = Math.min(MAX_QUANTITY, Math.max(0, next(before.quantity)));
      return api.countLoot(id, quantity);
    });
    if (isDone && before && !quantity) this.removed.set(before);
  }

  /** Puts back what was just taken out. */
  protected async undo({ id, quantity }: Loot): Promise<void> {
    if (await this.act((api) => api.countLoot(id, quantity))) this.removed.set(null);
  }

  /** Gives the players the real name of an item, or hides it again. */
  protected async reveal(one: Loot, isKnown: boolean): Promise<void> {
    if (await this.act((api) => api.revealLoot(one.id, isKnown)))
      this.revealed.set(isKnown ? one : null);
  }

  /** Opens an item to correct it, or closes the one that is open. */
  protected correct(id: string | null): void {
    const at = this.waiting().findIndex((one) => one.id === this.corrected());
    this.corrected.set(id);
    this.cursorTo(() => this.field() ?? this.correctors()[at]);
  }

  /** Keeps an item as it was corrected. */
  protected async keep(event: Event, { id }: Loot, name: string, hides: string): Promise<void> {
    event.preventDefault();
    if (!name.trim()) return;
    if (await this.act((api) => api.writeLoot(id, { name, hides }))) this.correct(null);
  }

  /** Names the chapter where an item was found. */
  protected chapterOf({ chapterId }: Loot): string | undefined {
    return this.campaign.value()?.chapters.find(({ id }) => id === chapterId)?.name;
  }
}
