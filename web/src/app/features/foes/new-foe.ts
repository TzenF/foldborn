import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { Campaign } from '@rules/campaign';
import { Api } from '../../core/api';
import { Language } from '../../core/language';
import { Problem } from '../../shared/problem';
import { Source } from '../../shared/source';
import { CampaignBar } from '../campaign/campaign-bar';
import { FoeInvent } from './foe-invent';
import { FoePick } from './foe-pick';
import { ownModels } from './model';
import { NewFoeStore } from './new-foe-store';

/** Where a new enemy comes from: the rules, the reader's other enemies, or nowhere. */
const TABS = ['ready', 'copy', 'invent'] as const;
type Tab = (typeof TABS)[number];

/** The page that adds an enemy, for a map or for the whole campaign. */
@Component({
  selector: 'app-new-foe',
  imports: [RouterLink, CampaignBar, FoeInvent, FoePick, Problem, Source],
  providers: [NewFoeStore],
  templateUrl: './new-foe.html',
  styleUrl: './new-foe.scss',
  host: { '[attr.data-world]': 'store.campaign.value()?.world' },
})
export class NewFoePage {
  readonly id = input.required<string>();
  /** The map and the chapter the reader comes from. */
  readonly map = input<string>();
  readonly chapter = input<string>();
  readonly tab = input<string>();
  /** The name the reader looked for in vain in the list. */
  readonly name = input<string>();
  private readonly language = inject(Language);
  protected readonly t = this.language.texts;
  protected readonly store = inject(NewFoeStore);
  protected readonly tabs = TABS;
  protected readonly on = computed<Tab>(() => TABS.find((tab) => tab === this.tab()) ?? 'ready');
  /** The enemies of the reader: those of this campaign first, then those of the others. */
  protected readonly mine = computed(() =>
    this.campaigns()?.flatMap((campaign) =>
      ownModels(campaign, this.language.code(), this.store.monsters()),
    ),
  );
  private readonly campaigns = signal<readonly Campaign[] | null>(null);
  private readonly api = inject(Api);

  /** Reads the campaign, and the others once the reader wants to copy an enemy. */
  constructor() {
    effect(() => {
      this.store.mapId.set(this.map());
      this.store.chapter.set(this.chapter());
    });
    effect(() => {
      this.id();
      untracked(() => void this.load());
    });
    effect(() => {
      if (this.on() !== 'copy' || !this.store.campaign.value()) return;
      untracked(() => void this.gather());
    });
  }

  /** Reads the campaign. */
  protected async load(): Promise<void> {
    await this.store.load(this.id());
  }

  /** Gathers the enemies of every campaign. */
  private async gather(): Promise<void> {
    const here = this.store.campaign.value()!;
    try {
      const others = (await this.api.campaigns()).filter(({ id }) => id !== here.id);
      const all = await Promise.all(others.map(({ id }) => this.api.campaign(id)));
      this.campaigns.set([here, ...all]);
    } catch {
      this.campaigns.set([here]); // those of this campaign are already there
    }
  }
}
