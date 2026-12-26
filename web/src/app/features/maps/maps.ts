import { Component, computed, effect, inject, input, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { Campaign, CombatMap } from '@rules/campaign';
import { chaptersOn, currentChapter } from '@rules/story';
import { Api } from '../../core/api';
import { Language, today } from '../../core/language';
import { Loaded } from '../../core/loaded';
import { Problem } from '../../shared/problem';
import { CampaignBar } from '../campaign/campaign-bar';
import { MapCard } from './map-card';

/** Every map of a campaign, those of the next session first. */
@Component({
  selector: 'app-maps',
  imports: [RouterLink, CampaignBar, MapCard, Problem],
  templateUrl: './maps.html',
  styleUrl: './maps.scss',
  host: { '[attr.data-world]': 'campaign.value()?.world' },
})
export class MapsPage {
  readonly id = input.required<string>();
  protected readonly t = inject(Language).texts;
  protected readonly campaign = new Loaded<Campaign>();
  /** The chapter being prepared. */
  protected readonly chapter = computed(() =>
    currentChapter(this.campaign.value()?.chapters ?? [], today()),
  );
  protected readonly next = computed(() => this.maps().filter(({ id }) => this.isNext(id)));
  protected readonly others = computed(() => this.maps().filter(({ id }) => !this.isNext(id)));
  private readonly maps = computed(() => this.campaign.value()?.maps ?? []);
  private readonly api = inject(Api);

  /** Reads the campaign each time the address names another one. */
  constructor() {
    effect(() => {
      this.id();
      untracked(() => void this.load());
    });
  }

  /** Reads the campaign. */
  protected async load(): Promise<void> {
    await this.campaign.load(() => this.api.campaign(this.id()));
  }

  /** Names the chapters that happen on a map. */
  protected chaptersOf({ id }: CombatMap): string {
    const chapters = this.campaign.value()?.chapters ?? [];
    if (!chapters.length) return '';
    const names = chaptersOn(id, chapters).map(({ name }) => name);
    return names.join(', ') || this.t().pages.unlinked;
  }

  /** Tells whether the next session happens on a map. */
  private isNext(id: string): boolean {
    return !!this.chapter()?.mapIds.includes(id);
  }
}
