import { DOCUMENT, Injectable, inject } from '@angular/core';
import { storageOf } from './storage';

const KEY = 'foldborn-campaign';

/** Remembers, in this browser, which campaign was open last. */
@Injectable({ providedIn: 'root' })
export class LastCampaign {
  private readonly storage = storageOf(inject(DOCUMENT).defaultView);

  /** Keeps the campaign that has just been opened. */
  keep(id: string): void {
    this.storage?.setItem(KEY, id);
  }

  /** Finds the campaign to go on with: the last one opened here, or else the first of the list, changed last. */
  among<C extends { id: string; ready: boolean }>(campaigns: readonly C[]): C | undefined {
    const ready = campaigns.filter((campaign) => campaign.ready);
    const id = this.storage?.getItem(KEY);
    return ready.find((campaign) => campaign.id === id) ?? ready[0];
  }
}
