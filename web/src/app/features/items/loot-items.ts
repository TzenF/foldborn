import { Component, effect, inject, input, signal, untracked, viewChild } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Api } from '../../core/api';
import { FoundPlace } from '../../core/found-place';
import { Language } from '../../core/language';
import { Problem } from '../../shared/problem';
import { CampaignBar } from '../campaign/campaign-bar';
import { OwnStore } from '../choices/own-store';
import { ItemChooser } from './item-chooser';
import type { Put } from './item-put';

/** The page that puts a magic item in the loot of the group. */
@Component({
  selector: 'app-loot-items',
  imports: [RouterLink, CampaignBar, ItemChooser, Problem],
  providers: [OwnStore],
  template: `
    @if (store.campaign.problem(); as problem) {
      <app-problem class="problem" [kind]="problem" (retry)="load()" />
    } @else if (store.campaign.value(); as campaign) {
      <app-campaign-bar
        on="loot"
        [campaign]="campaign"
        [tab]="t().item.choose"
        [from]="{ map: map(), fight: fight(), pawn: pawn() }"
      />
      <app-item-chooser
        place="loot"
        [about]="t().item.forLoot(campaign.name)"
        [tab]="tab()"
        [name]="name()"
        [item]="item()"
        [busy]="isBusy()"
        [failed]="hasFailed()"
        (taken)="put($event)"
      >
        <a
          class="button"
          data-testid="back"
          [routerLink]="['/campaigns', campaign.id, 'loot']"
          [queryParams]="{ map: map(), fight: fight(), pawn: pawn() }"
        >
          {{ t().item.backToLoot }}
        </a>
      </app-item-chooser>
    }
  `,
  styles: `
    @use 'tokens' as *;

    :host {
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      grid-template-rows: auto 1fr;
      min-height: $screen;
      background: linear-gradient($color-panel, $color-ground);
    }
    .problem {
      margin: 0 $gutter;
    }
  `,
  host: { '[attr.data-world]': 'store.campaign.value()?.world' },
})
export class LootItemsPage {
  readonly id = input.required<string>();
  readonly tab = input<string>();
  readonly name = input<string>();
  readonly item = input<string>();
  /** The map, or the fight, that the reader left to look at the loot. */
  readonly map = input<string>();
  readonly fight = input<string>();
  readonly pawn = input<string>();
  protected readonly t = inject(Language).texts;
  protected readonly store = inject(OwnStore);
  protected readonly isBusy = signal(false);
  protected readonly hasFailed = signal(false);
  private readonly chooser = viewChild(ItemChooser);
  private readonly api = inject(Api);
  private readonly router = inject(Router);
  private readonly place = inject(FoundPlace);

  /** Reads the campaign each time the address names another one. */
  constructor() {
    effect(() => {
      this.id();
      untracked(() => void this.load());
    });
  }

  /** Reads the campaign. */
  protected load(): Promise<void> {
    return this.store.load(this.id());
  }

  /** Puts the item in the loot, then goes back there to see it. */
  protected async put({ truth, hides }: Put): Promise<void> {
    if (this.isBusy()) return;
    this.isBusy.set(true);
    const name = truth.revealed ? truth.name : truth.seen;
    try {
      const { loot } = await this.api.addLoot(this.id(), {
        name,
        hides,
        truth,
        chapterId: null,
        quantity: 1,
      });
      this.hasFailed.set(false);
      this.place.added.set(name);
      // What is alike is counted on the same line, wherever it is.
      const line = loot.filter((one) => !one.heroId && one.name === name).at(-1);
      if (line) this.place.wanted.set(`loot:${line.id}`);
      await this.router.navigate(['/campaigns', this.id(), 'loot'], {
        queryParams: { map: this.map(), fight: this.fight(), pawn: this.pawn() },
      });
    } catch {
      this.hasFailed.set(true);
    } finally {
      this.isBusy.set(false);
    }
  }

  /** Lets the reader leave once what they wrote is kept, or if they accept to lose it. */
  async canLeave(): Promise<boolean> {
    return this.chooser()?.canLeave() ?? true;
  }
}
