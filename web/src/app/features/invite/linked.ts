import {
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
} from '@angular/core';
import type { CampaignContent } from '@rules/campaign';
import type { PlayersView } from '@rules/players-view';
import { Api } from '../../core/api';
import { Invitations } from '../../core/invitations';
import { Language } from '../../core/language';
import { SeenHandoutView } from '../../shared/seen-handout';
import { BoardView } from '../../shared/board-view';
import { pictureOf } from '../../shared/worlds';
import { seenSigns, seenTokens } from '../fight/seen';

/** What the screens of the players show right now, and what the game master can change about it. */
@Component({
  selector: 'app-linked',
  imports: [BoardView, SeenHandoutView],
  template: `
    @let now = invitations.now();
    @let handout = invitations.showing().handout;
    <h2>{{ t().table.following }}</h2>
    @if (now) {
      <p data-testid="screens">{{ t().table.allShow(now.screens) }}</p>
      @if (now.lost) {
        <p class="lost" role="status" data-testid="silent">{{ t().table.silent(now.lost) }}</p>
      }
      <div class="preview" data-testid="preview">
        @if (handout) {
          <app-seen-handout [handout]="handout" />
        } @else if (invitations.isShown() && view(); as seen) {
          <app-board-view
            [board]="seen"
            [tokens]="tokens()"
            [signs]="signs()"
            [frame]="seen.frame"
            [zone]="seen.zone"
            [active]="seen.fight?.active ?? null"
          />
        } @else {
          <img [src]="picture()" alt="" />
        }
      </div>
      <p class="name">
        {{ handout ? handout.name : invitations.isShown() ? now.map!.name : t().table.hiddenNow }}
      </p>
      @if (now.map?.id !== mapId()) {
        <button type="button" class="button" data-testid="put" (click)="put(mapId(), false)">
          {{ t().table.putOnTable }}
        </button>
      }
      @if (handout) {
        <button
          type="button"
          class="button"
          data-testid="withdraw"
          (click)="invitations.withdraw()"
        >
          {{ t().handouts.withdraw }}
        </button>
      } @else if (now.map; as map) {
        <button type="button" class="button" data-testid="hide" (click)="put(map.id, !now.hidden)">
          {{ now.hidden ? t().table.show : t().table.hide }}
        </button>
      }
      <button type="button" class="button" data-testid="more" (click)="more.emit()">
        {{ t().table.inviteMore }}
      </button>
      <button type="button" class="button" data-testid="disconnect" (click)="leave()">
        {{ t().table.disconnect }}
      </button>
      <details>
        <summary>{{ t().table.sleeps }}</summary>
        <p class="soft">{{ t().table.sleepsHelp }}</p>
      </details>
    }
    @if (invitations.hasFailed()) {
      <p class="error" role="alert">{{ t().table.failed }}</p>
    }
  `,
  styles: `
    @use 'tokens' as *;

    :host {
      display: grid;
      align-content: start;
      gap: $space-2;
      line-height: 1.3;
    }
    h2 {
      font-size: $title-md;
    }
    .lost {
      color: $color-hero;
      font-weight: 700;
    }
    .preview {
      --letter: 1rem;
      position: relative;
      height: clamp(8rem, 100dvh - 36rem, 15rem); // everything below stays in sight
      outline: $line solid $color-soft;
      background: $color-black;
      overflow: hidden;
      img {
        width: 100%;
        height: 100%;
        object-fit: cover;
        object-position: 50% 58%;
      }
    }
    .name {
      margin-bottom: $space-2;
      font-weight: 700;
    }
    summary {
      min-height: 2.25rem;
      font-weight: 700;
      cursor: pointer;
    }
  `,
})
export class Linked {
  /** The map the game master is on. */
  readonly mapId = input.required<string>();
  readonly campaign = input.required<Pick<CampaignContent, 'world' | 'imageId' | 'useImage'>>();
  /** Someone else wants in. */
  readonly more = output();
  /** Everyone was sent away. */
  readonly closed = output();
  protected readonly t = inject(Language).texts;
  protected readonly invitations = inject(Invitations);
  protected readonly view = signal<PlayersView | null>(null);
  protected readonly tokens = computed(() => seenTokens(this.view()!, this.t()));
  protected readonly signs = computed(() => seenSigns(this.view()!));
  protected readonly picture = computed(() => pictureOf(this.campaign()));
  private readonly api = inject(Api);
  private isOpen = true;

  /** Reads what the players see each time the invitation is read again. */
  constructor() {
    effect(() => {
      const id = this.invitations.isShown() ? this.invitations.now()!.map!.id : null;
      untracked(() => void this.look(id));
    });
    inject(DestroyRef).onDestroy(() => (this.isOpen = false));
  }

  /** Reads the very view that the server sends to the players. */
  private async look(id: string | null): Promise<void> {
    if (!id) return this.view.set(null);
    const view = await this.api.playersView(id).catch(() => null);
    if (view && this.isOpen && this.invitations.now()?.map?.id === id) this.view.set(view);
  }

  /** Changes what is on the table. */
  protected put(mapId: string, hidden: boolean): void {
    void this.invitations.put(mapId, hidden);
  }

  /** Sends everyone away, then closes. */
  protected async leave(): Promise<void> {
    await this.invitations.close();
    if (!this.invitations.now()) this.closed.emit();
  }
}
