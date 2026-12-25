import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import { type Campaign, MAX_WORDS } from '@rules/campaign';
import { type Loot, MAX_HIDES, type Treasure } from '@rules/loot';
import { Api } from '../../core/api';
import { Language } from '../../core/language';
import { Loaded } from '../../core/loaded';
import { CreatureToken } from '../../shared/creature-token';
import { Place } from '../../shared/place';
import { Problem } from '../../shared/problem';
import { WayBack } from '../../shared/way-back';
import { pictureOf } from '../../shared/worlds';
import { NoteLoot } from './note-loot';
import { PurseView } from './purse';

/** What the group found and nobody carries yet, what was given, and the money they share. */
@Component({
  selector: 'app-loot',
  imports: [RouterLink, CreatureToken, NoteLoot, Place, Problem, PurseView, WayBack],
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
  protected readonly pictureOf = pictureOf;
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
  protected readonly hasFailed = signal(false);
  private readonly api = inject(Api);
  /** The change being saved: the next one waits, so that the last answer is always the latest. */
  private last: Promise<unknown> = Promise.resolve();

  /** Reads the campaign each time the address names another one. */
  constructor() {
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
        return true;
      } catch {
        this.hasFailed.set(true);
        return false;
      }
    });
    this.last = done;
    return done;
  };

  /** Puts an item on the sheet of a character, or takes it back. */
  protected give({ id }: Loot, heroId: string | null): void {
    void this.act((api) => api.giveLoot(id, heroId));
  }

  /** Corrects an item. */
  protected async keep(event: Event, { id }: Loot, name: string, hides: string): Promise<void> {
    event.preventDefault();
    if (!name.trim()) return;
    if (await this.act((api) => api.writeLoot(id, { name, hides }))) this.corrected.set(null);
  }

  /** Forgets an item, after asking. */
  protected remove({ id, name }: Loot): void {
    if (!window.confirm(this.t().loot.confirmRemove(name))) return;
    void this.act((api) => api.dropLoot(id));
  }

  /** Names the chapter where an item was found. */
  protected chapterOf({ chapterId }: Loot): string | undefined {
    return this.campaign.value()?.chapters.find(({ id }) => id === chapterId)?.name;
  }
}
