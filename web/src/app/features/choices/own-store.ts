import { Injectable, computed, inject, signal } from '@angular/core';
import type { Campaign } from '@rules/campaign';
import {
  type ChoiceKind,
  type NewChoice,
  type OwnChoice,
  allChoices,
  isOffered,
} from '@rules/choices';
import { readyChoices } from '@rules/ready';
import { Api } from '../../core/api';
import { Language } from '../../core/language';
import { Loaded } from '../../core/loaded';

/** What the reader invented, and what a campaign offers of it. */
@Injectable()
export class OwnStore {
  private readonly api = inject(Api);
  private readonly language = inject(Language);
  readonly campaign = new Loaded<Campaign>();
  readonly own = computed(() => this.campaign.value()?.choices ?? []);
  readonly hidden = computed(() => this.campaign.value()?.hidden ?? []);
  readonly all = computed(() => allChoices(readyChoices(this.language.code()), this.own()));
  readonly hasFailed = signal(false);
  /** The change being saved: the next one waits, so that two quick clicks both count. */
  private last: Promise<unknown> = Promise.resolve();

  /** Reads the campaign, which comes with everything the reader invented. */
  load(id: string): Promise<void> {
    return this.campaign.load(() => this.api.campaign(id));
  }

  /** Offers something in this campaign, or stops: a group, or one choice. */
  offer(what: string, isOn: boolean): Promise<boolean> {
    return this.act(async () => {
      const others = this.hidden().filter((one) => one !== what);
      const { hidden } = await this.api.hideChoices(
        this.campaign.value()!.id,
        isOn ? others : [...others, what],
      );
      this.change({ hidden });
    });
  }

  /** Tells whether this campaign offers one of the reader's own choices. */
  offers({ id, kind }: OwnChoice): boolean {
    return isOffered(
      {
        id,
        own: true,
        ...(kind === 'spell' || kind === 'item' ? {} : { kind: kind satisfies ChoiceKind }),
      },
      this.hidden(),
    );
  }

  /** Keeps something new, or corrects what has this identifier, and gives back what is kept. */
  async keep(choice: NewChoice, id?: string): Promise<OwnChoice | null> {
    let kept: OwnChoice | null = null;
    await this.act(async () => {
      kept = await (id ? this.api.writeChoice(id, choice) : this.api.addChoice(choice));
      const one = kept;
      const others = this.own();
      this.change({
        choices: id ? others.map((old) => (old.id === id ? one : old)) : [...others, one],
      });
    });
    return kept;
  }

  /** Deletes something for good; the sheets keep what they have. */
  drop({ id }: OwnChoice): Promise<boolean> {
    return this.act(async () => {
      await this.api.dropChoice(id);
      this.change({
        choices: this.own().filter((one) => one.id !== id),
        hidden: this.hidden().filter((one) => one !== id),
      });
    });
  }

  /** Shows what was just saved. */
  private change(part: Partial<Campaign>): void {
    this.campaign.value.update((campaign) => campaign && { ...campaign, ...part });
  }

  /** Saves a change once the last one is over, and tells whether it was kept. */
  private act(change: () => Promise<void>): Promise<boolean> {
    const done = this.last.then(async () => {
      try {
        await change();
        this.hasFailed.set(false);
        return true;
      } catch {
        this.hasFailed.set(true);
        return false;
      }
    });
    this.last = done;
    return done;
  }
}
