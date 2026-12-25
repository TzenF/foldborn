import { DestroyRef, Directive, effect, inject, input, untracked } from '@angular/core';
import type { Side } from '@rules/campaign';
import { canLeave } from '../../core/autosave';
import { Language } from '../../core/language';
import { HeroStore } from './hero-store';

/** What every page about one player or one enemy does: read it, save it, and wait before leaving. */
@Directive({ host: { '[attr.data-world]': 'store.campaign.value()?.world' } })
export abstract class HeroPage {
  readonly id = input.required<string>();
  readonly heroId = input.required<string>();
  /** Comes with the address (app.routes.ts); without it, the page is about a player. */
  readonly side = input<Side, Side | undefined>('hero', { transform: (side) => side ?? 'hero' });
  protected readonly t = inject(Language).texts;
  protected readonly store = inject(HeroStore);

  /** Opens the creature named by the address, and stops saving once the page is closed. */
  constructor() {
    effect(() => {
      this.id();
      this.heroId();
      untracked(() => this.load());
    });
    inject(DestroyRef).onDestroy(() => this.store.close());
  }

  /** Reads the creature. */
  protected load(): void {
    void this.store.load(this.id(), this.heroId(), this.side());
  }

  /** Lets the reader leave once the sheet is saved. */
  async canLeave(): Promise<boolean> {
    const save = this.store.save();
    return !save || canLeave([save], this.t().leaveUnsaved);
  }
}
