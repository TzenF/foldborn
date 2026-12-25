import { Component, DestroyRef, inject, input } from '@angular/core';
import { Invitations } from '../../core/invitations';
import { Language } from '../../core/language';
import { ShownNow } from '../handouts/shown-now';

/** Reminds the game master who prepares a map of what the players are looking at meanwhile. */
@Component({
  selector: 'app-on-table',
  imports: [ShownNow],
  template: `
    @if (invitations.showing().handout) {
      <app-shown-now />
    } @else if (invitations.now(); as now) {
      <p role="status" data-testid="on-table">
        <strong>
          @if (!invitations.isShown()) {
            {{ t().table.seeLandscape }}
          } @else if (now.map!.id === mapId()) {
            {{ t().table.seeThis }}
          } @else {
            {{ t().table.stillSee(now.map!.name) }}
          }
        </strong>
        {{
          invitations.isShown() && now.map!.id === mapId()
            ? t().table.liveChanges
            : t().table.staysSecret
        }}
      </p>
      @if (invitations.isShown() && now.map!.id === mapId()) {
        <button type="button" class="button" data-testid="table-hide" (click)="put(true)">
          {{ t().table.hide }}
        </button>
      } @else {
        <button type="button" class="button" data-testid="table-put" (click)="put(false)">
          {{ t().table.putOnTable }}
        </button>
      }
    }
  `,
  styles: `
    @use 'tokens' as *;

    :host {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: $space-1 $space-4;
      padding: $space-1 $space-1 $space-1 $space-4;
      background: $color-panel;
    }
    :host:empty {
      display: none;
    }
    p {
      line-height: 1.25;
    }
  `,
})
export class OnTable {
  readonly mapId = input.required<string>();
  protected readonly t = inject(Language).texts;
  protected readonly invitations = inject(Invitations);

  /** Follows the invitation for as long as the strip is there. */
  constructor() {
    this.invitations.follow(inject(DestroyRef));
  }

  /** Puts this map on the table, or hides it. */
  protected put(hidden: boolean): void {
    void this.invitations.put(this.mapId(), hidden);
  }
}
