import { Component, DestroyRef, effect, inject, input, signal, untracked } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { COLORS, type Campaign, type Creature, FIGURES, MAX_NAME, nextOf } from '@rules/campaign';
import { EMPTY_SHEET } from '@rules/sheet';
import { Api } from '../../core/api';
import { CampaignSave, CreatureSave, canLeave } from '../../core/autosave';
import { Language } from '../../core/language';
import { Loaded } from '../../core/loaded';
import { nameTab } from '../../core/tab-title';
import { CreatureToken } from '../../shared/creature-token';
import { TextField } from '../../shared/fields';
import { PdfButton } from '../../shared/pdf-button';
import { Problem } from '../../shared/problem';
import { SaveStatusLine } from '../../shared/save-status';
import { pictureOf } from '../../shared/worlds';
import { CampaignBar } from '../campaign/campaign-bar';

/** The page where the players are added in a row, right after the universe or at any time later. */
@Component({
  selector: 'app-players',
  imports: [RouterLink, CampaignBar, CreatureToken, PdfButton, Problem, SaveStatusLine, TextField],
  templateUrl: './players.html',
  styleUrl: './players.scss',
  host: { '[attr.data-world]': 'campaign.value()?.world' },
})
export class PlayersPage {
  readonly id = input.required<string>();
  protected readonly t = inject(Language).texts;
  protected readonly maxName = MAX_NAME;
  protected readonly pictureOf = pictureOf;
  protected readonly campaign = new Loaded<Campaign>();
  /** The players, and always one more that waits for a name. */
  protected readonly players = signal<readonly CreatureSave[]>([]);
  private readonly api = inject(Api);
  private readonly router = inject(Router);

  /** Reads the campaign, and always keeps an empty place at the end. */
  constructor() {
    effect(() => {
      this.id();
      untracked(() => void this.load());
    });
    effect(() => {
      const last = this.players().at(-1);
      if (last?.current().name.trim()) untracked(() => this.addPlace());
    });
    inject(DestroyRef).onDestroy(() => this.close());
    // While the campaign is being created, this page has no menu to name its tab.
    const campaign = this.campaign.value;
    nameTab(() => (campaign()?.ready === false ? this.t().pages.players : null), campaign);
  }

  /** Reads the campaign and its players. */
  protected async load(): Promise<void> {
    await this.campaign.load(() => this.api.campaign(this.id()));
    const campaign = this.campaign.value();
    if (!campaign) return;
    this.close();
    const heroes = campaign.creatures.filter(({ side }) => side === 'hero');
    this.players.set(heroes.map((hero) => new CreatureSave(this.api, campaign.id, hero)));
    this.addPlace();
  }

  /** Lets the reader leave once everyone is saved. */
  canLeave(): Promise<boolean> {
    return canLeave(this.players(), this.t().leaveUnsaved);
  }

  /** Ends the creation, or comes back to the campaign. */
  protected async openCampaign(): Promise<void> {
    const campaign = this.campaign.value();
    if (!campaign || !(await this.canLeave())) return;
    if (!campaign.ready) {
      const save = new CampaignSave(this.api, campaign);
      save.read(campaign);
      save.change({ ready: true });
      if (!(await save.settled())) {
        save.close();
        this.campaign.problem.set('failed');
        return;
      }
    }
    await this.router.navigate(['/campaigns', campaign.id, ...(campaign.ready ? ['people'] : [])]);
  }

  /** Adds an empty place, with a look nobody has yet. */
  private addPlace(): void {
    const others = this.players().map((player) => player.current());
    const creature: Creature = {
      id: '',
      version: 0,
      side: 'hero',
      name: '',
      player: '',
      figure: nextOf(
        FIGURES,
        others.map(({ figure }) => figure),
      ),
      color: nextOf(
        COLORS,
        others.map(({ color }) => color),
      ),
      imageId: null,
      pdfId: null,
      pdfName: null,
      sheet: EMPTY_SHEET,
    };
    this.players.update((players) => [...players, new CreatureSave(this.api, this.id(), creature)]);
  }

  /** Stops saving what is no longer on the page. */
  private close(): void {
    for (const player of this.players()) player.close();
  }
}
