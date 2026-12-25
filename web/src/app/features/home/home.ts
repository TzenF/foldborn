import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { type CampaignSummary, firstSentence } from '@rules/campaign';
import { Api } from '../../core/api';
import { Language } from '../../core/language';
import { Loaded } from '../../core/loaded';
import { Door } from '../../shared/door';
import { LanguageSwitch } from '../../shared/language-switch';
import { Problem } from '../../shared/problem';

/** The first page: the die of worlds, then one door per campaign. */
@Component({
  selector: 'app-home',
  imports: [RouterLink, Door, LanguageSwitch, Problem],
  templateUrl: './home.html',
  styleUrl: './home.scss',
})
export class Home {
  protected readonly t = inject(Language).texts;
  protected readonly campaigns = new Loaded<CampaignSummary[]>();
  /** How many things are in the trash. */
  protected readonly thrown = signal(0);
  protected readonly firstSentence = firstSentence;
  private readonly api = inject(Api);

  /** Asks for the campaigns as soon as the page exists. */
  constructor() {
    this.load();
  }

  /** Reads the campaigns, and what is in the trash. */
  protected load(): void {
    void this.campaigns.load(async () => {
      const [campaigns, trash] = await Promise.all([this.api.campaigns(), this.api.trash()]);
      this.thrown.set(trash.length);
      return campaigns;
    });
  }

  /** Leads to a campaign, or to where its creation stopped. */
  protected address({ id, ready }: CampaignSummary): string[] {
    return ready ? ['/campaigns', id] : ['/campaigns', id, 'players'];
  }
}
