import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { TrashItem } from '@rules/campaign';
import { Api } from '../../core/api';
import { Language } from '../../core/language';
import { Loaded } from '../../core/loaded';
import { nameTab } from '../../core/tab-title';
import { BoardView } from '../../shared/board-view';
import { CreatureToken } from '../../shared/creature-token';
import { Door } from '../../shared/door';
import { ItemIcon } from '../../shared/item-icon';
import { Problem } from '../../shared/problem';

/** Under this many days, the reader is warned. */
const SOON = 5;

/** What was thrown away and can still come back. */
@Component({
  selector: 'app-trash',
  imports: [RouterLink, BoardView, CreatureToken, Door, ItemIcon, Problem],
  templateUrl: './trash.html',
  styleUrl: './trash.scss',
})
export class TrashPage {
  protected readonly t = inject(Language).texts;
  protected readonly trash = new Loaded<TrashItem[]>();
  protected readonly soon = SOON;
  private readonly api = inject(Api);

  /** Reads the trash as soon as the page exists. */
  constructor() {
    nameTab(() => this.t().pages.tabs.trash);
    this.load();
  }

  /** Reads the trash. */
  protected load(): void {
    void this.trash.load(() => this.api.trash());
  }

  /** Says what an item is and what it holds. */
  protected contentOf(item: TrashItem): string {
    if (item.kind === 'campaigns') return this.t().thrownCampaign(item.heroCount, item.mapCount);
    if (item.kind === 'maps') return this.t().thrownMap(item.campaign);
    if (item.kind === 'chapters' || item.kind === 'shops') {
      const words = item.kind === 'shops' ? this.t().shop.inTrash : this.t().thrownChapter;
      return words(item.campaign);
    }
    if (item.side === 'hero') return this.t().thrownHero(item.campaign);
    if (item.side === 'other') return this.t().fight.thrownOther(item.campaign);
    return this.t().thrownFoe(item.campaign);
  }

  /** Takes something back, then shows what is left. */
  protected async restore({ kind, id }: TrashItem): Promise<void> {
    await this.trash.load(async () => {
      await this.api.restore(kind, id);
      return this.api.trash();
    });
  }
}
