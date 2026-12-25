import {
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';
import type { PlayersView } from '@rules/players-view';
import { Api } from '../../core/api';
import { Lost } from './lost';
import { Scene } from './scene';

/** How often this window asks what is new, and how many failures in a row it accepts before saying so. */
const DELAY = 400;
const PATIENCE = 4;

/**
 * The window to put on a second screen of this computer. It only shows what the players may see: it has no button, and the server never
 * sends it anything else.
 */
@Component({
  selector: 'app-table',
  imports: [Lost, Scene],
  template: `
    @if (view(); as seen) {
      <app-scene [view]="seen" />
    }
    @if (isLost()) {
      <app-lost [hasPicture]="!!view()" />
    }
  `,
  styles: `
    :host {
      display: block;
      height: 100dvh;
    }
  `,
  host: { '[attr.data-world]': 'view()?.world' },
})
export class TablePage {
  readonly mapId = input.required<string>();
  protected readonly view = signal<PlayersView | null>(null);
  private readonly failures = signal(0);
  protected readonly isLost = computed(() => this.failures() >= PATIENCE);
  private readonly api = inject(Api);
  private timer: ReturnType<typeof setTimeout> | undefined;
  private last = '';

  /** Follows the map named by the address until the window closes. */
  constructor() {
    effect(() => {
      const mapId = this.mapId();
      untracked(() => {
        clearTimeout(this.timer);
        void this.follow(mapId);
      });
    });
    inject(DestroyRef).onDestroy(() => {
      this.last = 'closed';
      clearTimeout(this.timer);
    });
  }

  /** Asks what the players see, draws it if it changed, then asks again a little later. */
  private async follow(mapId: string): Promise<void> {
    try {
      const view = await this.api.playersView(mapId);
      if (this.last === 'closed' || mapId !== this.mapId()) return;
      const text = JSON.stringify(view);
      if (text !== this.last) this.view.set(view);
      this.last = text;
      this.failures.set(0);
    } catch {
      this.failures.update((count) => count + 1);
    }
    if (this.last !== 'closed') this.timer = setTimeout(() => void this.follow(mapId), DELAY);
  }
}
