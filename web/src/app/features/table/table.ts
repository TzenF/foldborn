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
import { Language } from '../../core/language';
import { BoardView } from '../../shared/board-view';
import { PlayersPanel } from '../fight/players-panel';
import { seenPlaces, seenSigns, seenTokens } from '../fight/seen';
import { Turns } from '../fight/turns';

/** How often this window asks what is new, and how many failures in a row it accepts before saying so. */
const DELAY = 400;
const PATIENCE = 4;

/**
 * The window to put on a second screen. It only shows what the players may see: it has no button, and the server never
 * sends it anything else.
 */
@Component({
  selector: 'app-table',
  imports: [BoardView, PlayersPanel, Turns],
  template: `
    @if (view(); as seen) {
      @if (seen.fight; as fight) {
        <app-turns [round]="fight.round" [places]="places()" [active]="fight.active" />
      }
      <main>
        <app-board-view
          data-testid="board"
          [board]="seen"
          [tokens]="tokens()"
          [signs]="signs()"
          [frame]="seen.frame"
          [zone]="seen.zone"
          [active]="seen.fight?.active ?? null"
        />
      </main>
      <app-players-panel [view]="seen" />
    }
    @if (isLost()) {
      <p class="lost" role="alert" data-testid="lost">{{ t().fight.lost }}</p>
    }
  `,
  styles: `
    @use 'tokens' as *;

    :host {
      display: grid;
      grid-template: auto minmax(0, 1fr) / minmax(0, 1fr) $fight-panel;
      height: 100dvh;
      background: $color-panel;
    }
    app-turns {
      grid-column: 1 / -1;
      min-height: 4.5rem;
      padding: 0 $space-4;
      background: $color-ground-deep;
    }
    main {
      grid-area: 2 / 1;
      min-height: 0;
      background: $color-black;
    }
    app-players-panel {
      grid-area: 2 / 2;
      min-height: 0;
      padding: $space-4 $space-4 $space-4 $space-6;
      overflow-y: auto;
    }
    .lost {
      position: fixed;
      inset: auto 0 0;
      padding: $space-4 $space-6;
      background: $color-black;
      font-size: $text-lg;
      text-align: center;
    }
    @media (max-width: $medium) {
      :host {
        grid-template: auto minmax(0, 3fr) minmax(0, 2fr) / minmax(0, 1fr);
      }
      app-players-panel {
        grid-area: 3 / 1;
      }
    }
  `,
  host: { '[attr.data-world]': 'view()?.world' },
})
export class TablePage {
  readonly mapId = input.required<string>();
  protected readonly t = inject(Language).texts;
  protected readonly view = signal<PlayersView | null>(null);
  protected readonly tokens = computed(() => seenTokens(this.view()!, this.t()));
  protected readonly signs = computed(() => seenSigns(this.view()!));
  protected readonly places = computed(() => seenPlaces(this.view()!));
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
