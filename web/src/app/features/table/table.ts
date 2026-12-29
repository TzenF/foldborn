import {
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  input,
  linkedSignal,
  signal,
  untracked,
} from '@angular/core';
import type { TableView } from '@rules/invitation';
import { Api } from '../../core/api';
import { Language } from '../../core/language';
import { nameTab } from '../../core/tab-title';
import { SeenHandoutView } from '../../shared/seen-handout';
import { mapBehind } from './behind';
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
  imports: [Lost, Scene, SeenHandoutView],
  template: `
    @if (view(); as seen) {
      <app-scene [view]="seen" />
    }
    @if (handout(); as handout) {
      <app-seen-handout class="cover" [handout]="handout" />
    }
    @if (isLost()) {
      <app-lost [hasPicture]="!!table()" />
    }
  `,
  styles: `
    :host {
      display: block;
      height: 100dvh;
    }
    .cover {
      position: fixed;
      inset: 0;
    }
  `,
  host: { '[attr.data-world]': 'view()?.world' },
})
export class TablePage {
  readonly mapId = input.required<string>();
  protected readonly table = signal<TableView | null>(null);
  protected readonly view = linkedSignal({ source: this.table, computation: mapBehind });
  protected readonly handout = computed(() => {
    const table = this.table();
    return table?.kind === 'handout' ? table.handout : null;
  });
  private readonly failures = signal(0);
  protected readonly isLost = computed(() => this.failures() >= PATIENCE);
  private readonly api = inject(Api);
  private timer: ReturnType<typeof setTimeout> | undefined;
  private last = '';

  /** Follows the map named by the address until the window closes. */
  constructor() {
    const t = inject(Language).texts;
    nameTab(() => t().pages.tabs.table);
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
      const table = await this.api.window(mapId);
      if (this.last === 'closed' || mapId !== this.mapId()) return;
      const text = JSON.stringify(table);
      if (text !== this.last) this.table.set(table);
      this.last = text;
      this.failures.set(0);
    } catch {
      this.failures.update((count) => count + 1);
    }
    if (this.last !== 'closed') this.timer = setTimeout(() => void this.follow(mapId), DELAY);
  }
}
