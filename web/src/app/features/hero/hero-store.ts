import { Injectable, computed, inject, signal } from '@angular/core';
import type { Campaign, Creature, Side } from '@rules/campaign';
import {
  EMPTY_SHEET,
  type Lines,
  type Sheet,
  type SheetText,
  type SheetWord,
  changeLine,
} from '@rules/sheet';
import { Api } from '../../core/api';
import { CreatureSave } from '../../core/autosave';
import { Loaded } from '../../core/loaded';

/** Finds the address of the sheet of someone. */
export function sheetPath(
  campaignId: string,
  { id, side }: Pick<Creature, 'id' | 'side'>,
): string[] {
  return ['/campaigns', campaignId, side === 'hero' ? 'heroes' : 'foes', id];
}

/** Holds the player or the enemy whose sheet is open, for every part of the pages that show it. */
@Injectable()
export class HeroStore {
  private readonly api = inject(Api);
  readonly campaign = new Loaded<Campaign>();
  readonly save = signal<CreatureSave | null>(null);
  readonly hero = computed(() => this.save()?.current() ?? null);
  readonly sheet = computed(() => this.hero()?.sheet ?? EMPTY_SHEET);
  /** The address of the sheet, whoever it is about. */
  readonly path = computed(() => {
    const hero = this.hero();
    const campaign = this.campaign.value();
    return hero && campaign ? sheetPath(campaign.id, hero) : [];
  });
  /** Every player of the campaign, as they were when the page opened. */
  readonly heroes = computed(
    () => this.campaign.value()?.creatures.filter(({ side }) => side === 'hero') ?? [],
  );

  /** Reads the campaign and opens the sheet of one player, or of anyone else. */
  async load(campaignId: string, heroId: string, side: Side = 'hero'): Promise<void> {
    await this.campaign.load(() => this.api.campaign(campaignId));
    if (this.campaign.problem()) return;
    this.close();
    const hero = this.campaign
      .value()
      ?.creatures.find(
        (creature) => creature.id === heroId && (creature.side === 'hero') === (side === 'hero'),
      );
    this.save.set(hero ? new CreatureSave(this.api, campaignId, hero) : null);
    if (!hero) this.campaign.problem.set('notFound');
  }

  /** Changes something else than the sheet: the name, the look, the files. */
  change(part: Partial<Creature>): void {
    this.save()?.change(part);
  }

  /** Changes a part of the sheet. */
  set(part: Partial<Sheet>): void {
    this.apply((sheet) => ({ ...sheet, ...part }));
  }

  /** Writes one of the texts of the sheet. */
  write(part: SheetWord | SheetText, text: string): void {
    this.set({ [part]: text });
  }

  /** Changes the sheet with one of its rules. */
  apply(change: (sheet: Sheet) => Sheet): void {
    this.change({ sheet: change(this.sheet()) });
  }

  /** Changes a part of one line of a list. */
  setLine<L extends Lines>(list: L, at: number, part: Partial<Sheet[L][number]>): void {
    this.apply((sheet) => changeLine(sheet, list, at, part));
  }

  /** Stops saving, once the page is gone. */
  close(): void {
    this.save()?.close();
  }
}
