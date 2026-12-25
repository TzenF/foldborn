import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import type { Invitation } from '@rules/invitation';
import { Api } from './api';

/** How often the page of the game master counts the screens. */
const DELAY = 1500;

/** Follows the invitation of the players: who is linked, and what is on the table. */
@Injectable({ providedIn: 'root' })
export class Invitations {
  private readonly api = inject(Api);
  /** The invitation that is open, if any. */
  readonly now = signal<Invitation | null>(null);
  readonly hasFailed = signal(false);
  readonly isShown = computed(() => !!this.now()?.map && !this.now()!.hidden);
  /** How many pages want to know, and what makes them ask again. */
  private readers = 0;
  private timer: ReturnType<typeof setTimeout> | undefined;
  /** Counts the changes made here: an answer that left before the last one is out of date. */
  private changes = 0;

  /** Keeps the invitation up to date for as long as a page is open. */
  follow(page: DestroyRef): void {
    this.readers += 1;
    if (this.readers === 1) void this.refresh();
    page.onDestroy(() => {
      this.readers -= 1;
      if (!this.readers) clearTimeout(this.timer);
    });
  }

  /** Lets the players in, with a map on the table, shown or not yet. */
  open(mapId: string, hidden = false): Promise<void> {
    return this.change(() => this.api.invite(mapId, hidden));
  }

  /** Puts a map on the table, or hides the one that is there. */
  put(mapId: string, hidden = false): Promise<void> {
    return this.change(() => this.api.putOnTable(mapId, hidden));
  }

  /** Sends everyone away. */
  close(): Promise<void> {
    return this.change(async () => {
      await this.api.disconnect();
      return null;
    });
  }

  /** Changes the invitation and shows what came out of it. */
  private async change(request: () => Promise<Invitation | null>): Promise<void> {
    this.changes += 1;
    this.hasFailed.set(false);
    try {
      this.now.set(await request());
    } catch {
      this.hasFailed.set(true);
    }
  }

  /** Reads the invitation again, then waits a little. A server that does not answer changes nothing here. */
  private async refresh(): Promise<void> {
    clearTimeout(this.timer);
    const { changes } = this;
    const now = await this.api.invitation().catch(() => undefined);
    if (now !== undefined && changes === this.changes) this.now.set(now);
    if (this.readers) this.timer = setTimeout(() => void this.refresh(), DELAY);
  }
}
