import { Component, booleanAttribute, effect, inject, input, viewChild } from '@angular/core';
import { type Params, RouterLink } from '@angular/router';
import type { Campaign } from '@rules/campaign';
import { Language } from '../../core/language';
import { LastCampaign } from '../../core/last-campaign';
import { CampaignSearch } from '../search/campaign-search';

/** The pages of the menu, in their order, and their addresses. */
const PAGES = [
  { name: 'session', path: [] },
  { name: 'story', path: ['story'] },
  { name: 'people', path: ['people'] },
  { name: 'maps', path: ['maps'] },
  { name: 'loot', path: ['loot'] },
] as const;
export type CampaignPageName = (typeof PAGES)[number]['name'] | 'settings';

/** The menu of a campaign, the same on all its pages: only a map and a fight take the whole screen. */
@Component({
  selector: 'app-campaign-bar',
  imports: [RouterLink, CampaignSearch],
  templateUrl: './campaign-bar.html',
  styleUrl: './campaign-bar.scss',
})
export class CampaignBar {
  readonly campaign = input.required<Campaign>();
  /** The page the reader is on. */
  readonly on = input.required<CampaignPageName>();
  /** True on a page that belongs to that one: a chapter, a sheet. */
  readonly inside = input(false, { transform: booleanAttribute });
  /** Where the pages found must lead back: a map, a fight, a chapter. */
  readonly from = input<Params>({});
  protected readonly t = inject(Language).texts;
  protected readonly pages = PAGES;
  protected readonly search = viewChild.required(CampaignSearch);

  /** Remembers that this campaign is the one being prepared. */
  constructor() {
    const last = inject(LastCampaign);
    effect(() => last.keep(this.campaign().id));
  }

  /** Tells whether a page of the menu is the one shown, or the one that holds it. */
  protected currentOf(name: CampaignPageName): 'page' | 'true' | null {
    if (name !== this.on()) return null;
    return this.inside() ? 'true' : 'page';
  }
}
