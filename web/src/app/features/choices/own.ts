import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CHOICE_KINDS, type OwnChoice } from '@rules/choices';
import { Language } from '../../core/language';
import { Problem } from '../../shared/problem';
import { CampaignBar } from '../campaign/campaign-bar';
import { Offers } from './offers';
import { OwnStore } from './own-store';

/** Everything the reader invented, and what the campaign offers. */
@Component({
  selector: 'app-own',
  imports: [CampaignBar, Offers, Problem, RouterLink],
  providers: [OwnStore],
  templateUrl: './own.html',
  styleUrl: './own.scss',
  host: { '[attr.data-world]': 'store.campaign.value()?.world' },
})
export class OwnPage {
  readonly id = input.required<string>();
  protected readonly t = inject(Language).texts;
  protected readonly store = inject(OwnStore);
  /** Each kind, with what the reader invented of it. */
  protected readonly groups = computed(() =>
    [...CHOICE_KINDS, 'spell' as const, 'item' as const].map((kind) => ({
      kind,
      // A magic item is invented where it is chosen.
      create:
        kind === 'item'
          ? { path: ['loot', 'items'], query: { tab: 'invent' } }
          : { path: ['choices', 'new', kind], query: {} },
      choices: this.store
        .own()
        .filter((choice) => choice.kind === kind)
        .sort((a, b) => a.content.name.localeCompare(b.content.name)),
    })),
  );
  /** What was just deleted, to undo it. */
  protected readonly removed = signal<OwnChoice | null>(null);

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

  /** Deletes something. */
  protected async remove(choice: OwnChoice): Promise<void> {
    if (await this.store.drop(choice)) this.removed.set(choice);
  }

  /** Puts back what was just deleted. */
  protected async undo(choice: OwnChoice): Promise<void> {
    const { id: _, ...content } = choice;
    if (await this.store.keep(content)) this.removed.set(null);
  }
}
