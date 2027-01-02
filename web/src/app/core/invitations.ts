import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import type { Creature } from '@rules/campaign';
import type { Handout, Showing, ToShow } from '@rules/handouts';
import { type Invitation, type Shown, type TableView, seenInstead } from '@rules/invitation';
import type { Shop } from '@rules/market';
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
  /** What the screens show in place of the map, and how many follow. */
  readonly showing = signal<Showing>({ handout: null, shop: null, screens: 0 });
  /** What covers the map, and its name: a picture, a letter or a shop. */
  readonly instead = computed(() => this.showing().handout ?? this.showing().shop);
  /** What fills this very screen, because no other one was linked. */
  readonly here = signal<Extract<TableView, { readonly kind: 'handout' | 'shop' }> | null>(null);
  readonly showFailed = signal(false);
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

  /** Shows a picture or a letter on the screens, or on this one when there is no other. */
  show(handout: Handout): Promise<void> {
    return this.cover({ handoutId: handout.id }, { handout });
  }

  /** Shows a shop in the same way. */
  showShop(shop: Shop, keeper: Creature | null): Promise<void> {
    return this.cover({ shopId: shop.id }, { shop, keeper });
  }

  /** Takes it off every screen: the map comes back as it was. */
  withdraw(): Promise<void> {
    this.here.set(null);
    return this.changeShowing(() => this.api.withdraw());
  }

  /** Covers the map with something: on the screens, or on this one when there is no other. */
  private async cover(what: ToShow, shown: Shown): Promise<void> {
    await this.changeShowing(() => this.api.show(what));
    if (this.showFailed() || this.showing().screens) return;
    const seen = seenInstead(shown);
    if (seen.kind === 'handout' || seen.kind === 'shop') this.here.set(seen);
  }

  /** Changes what is shown in place of the map. */
  private async changeShowing(request: () => Promise<Showing>): Promise<void> {
    this.changes += 1;
    this.showFailed.set(false);
    try {
      this.showing.set(await request());
    } catch {
      this.showFailed.set(true);
    }
  }

  /** Changes the invitation and shows what came out of it. A map put on the table takes the place of anything else. */
  private async change(request: () => Promise<Invitation | null>): Promise<void> {
    this.changes += 1;
    this.hasFailed.set(false);
    try {
      this.now.set(await request());
      this.showing.update((showing) => ({ ...showing, handout: null, shop: null }));
    } catch {
      this.hasFailed.set(true);
    }
  }

  /** Reads the invitation again, then waits a little. A server that does not answer changes nothing here. */
  private async refresh(): Promise<void> {
    clearTimeout(this.timer);
    const { changes } = this;
    const answer = await this.api.invitation().catch(() => undefined);
    if (answer && changes === this.changes) {
      this.now.set(answer.invitation);
      this.showing.set(answer.showing);
    }
    if (this.readers) this.timer = setTimeout(() => void this.refresh(), DELAY);
  }
}
