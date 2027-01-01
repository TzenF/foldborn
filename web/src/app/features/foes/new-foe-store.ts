import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import type { Campaign, NewCreature } from '@rules/campaign';
import { difficultyOf, levelOf } from '@rules/difficulty';
import type { ReadyMonster } from '@rules/monsters';
import { Api } from '../../core/api';
import { Language } from '../../core/language';
import { Loaded } from '../../core/loaded';
import { isSame } from '../../core/same';
import { readyModels } from './model';

/** What the filters of the list were set to: they stay from one enemy to the next. */
@Injectable({ providedIn: 'root' })
export class FoeFilters {
  /** Empty for every kind. */
  readonly kind = signal('');
  /** Null as long as the reader chose nothing: the list then stops at the level of the group. */
  readonly power = signal<string | null>(null);
}

/** What the page that adds an enemy knows: the campaign, the map it is for, and the fight that waits there. */
@Injectable()
export class NewFoeStore {
  readonly campaign = new Loaded<Campaign>();
  /** The map and the chapter the reader comes from, if any. */
  readonly mapId = signal<string | undefined>(undefined);
  readonly chapter = signal<string | undefined>(undefined);
  readonly map = computed(() => this.campaign.value()?.maps.find(({ id }) => id === this.mapId()));
  readonly fight = computed(() =>
    difficultyOf(this.campaign.value()?.creatures ?? [], this.map()?.pawns ?? []),
  );
  readonly level = computed(() => levelOf(this.fight().players));
  /** The fight of the map is still being prepared. */
  readonly isAhead = computed(() => !!this.map() && !this.map()!.fight);
  private readonly language = inject(Language);
  /** The monsters of the rules, once they are there. */
  readonly monsters = signal<readonly ReadyMonster[]>([]);
  readonly ready = computed(() => readyModels(this.monsters(), this.language.code()));
  readonly busy = signal(false);
  readonly failed = signal(false);
  private readonly api = inject(Api);
  private readonly router = inject(Router);

  /** Brings the monsters of the rules, too heavy to come with the page. */
  constructor() {
    void import('@rules/monster-list').then(({ MONSTERS }) => this.monsters.set(MONSTERS));
  }

  /** Reads a campaign. */
  async load(id: string): Promise<void> {
    await this.campaign.load(() => this.api.campaign(id));
  }

  /** Adds the enemy, then goes back with it in hand: to the map, or to the characters. */
  async add(foe: Omit<NewCreature, 'side'>, count = 1): Promise<void> {
    const campaign = this.campaign.value();
    if (!campaign || this.busy()) return;
    this.busy.set(true);
    this.failed.set(false);
    try {
      const wanted: NewCreature = { ...foe, side: 'foe' };
      const map = this.map();
      // The same enemy, never changed since: a second sheet would only make two lists of it.
      const twin =
        map &&
        campaign.creatures.find(({ side, name, figure, imageId, sheet }) =>
          isSame({ side, name, figure, imageId, sheet }, wanted),
        );
      const { id } = twin ?? (await this.api.addCreature(campaign.id, wanted));
      if (map)
        await this.router.navigate(['/campaigns', campaign.id, 'maps', map.id], {
          queryParams: { place: id, many: count, chapter: this.chapter() },
        });
      else await this.router.navigate(['/campaigns', campaign.id, 'people']);
    } catch {
      this.failed.set(true);
    } finally {
      this.busy.set(false);
    }
  }
}
