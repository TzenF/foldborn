import { Component, computed, effect, inject, input, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { Campaign, Creature } from '@rules/campaign';
import { Api } from '../../core/api';
import { Language } from '../../core/language';
import { Loaded } from '../../core/loaded';
import { CreatureDialog } from '../../shared/creature-dialog';
import { CreatureToken } from '../../shared/creature-token';
import { Health } from '../../shared/health';
import { Problem } from '../../shared/problem';
import { CampaignBar } from '../campaign/campaign-bar';

/** Everyone in a campaign: the players, the enemies planned, and those the game master plays. */
@Component({
  selector: 'app-people',
  imports: [RouterLink, CampaignBar, CreatureDialog, CreatureToken, Health, Problem],
  templateUrl: './people.html',
  styleUrl: './people.scss',
  host: { '[attr.data-world]': 'campaign.value()?.world' },
})
export class PeoplePage {
  readonly id = input.required<string>();
  protected readonly t = inject(Language).texts;
  protected readonly campaign = new Loaded<Campaign>();
  protected readonly heroes = computed(() => this.creatures('hero'));
  protected readonly foes = computed(() => this.creatures('foe'));
  protected readonly others = computed(() => this.creatures('other'));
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

  /** Sums up who a player is: "Rogue, level 5". */
  protected roleOf({ sheet }: Creature): string {
    const level = sheet.level === null ? '' : this.t().level(sheet.level);
    return [sheet.role, level].filter(Boolean).join(', ');
  }

  /** Shows a creature that was just added. */
  protected add(creature: Creature): void {
    this.campaign.value.update(
      (campaign) => campaign && { ...campaign, creatures: [...campaign.creatures, creature] },
    );
  }

  /** Lists the creatures of one side. */
  private creatures(side: Creature['side']): Creature[] {
    return this.campaign.value()?.creatures.filter((creature) => creature.side === side) ?? [];
  }
}
