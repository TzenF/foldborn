import { Component, inject } from '@angular/core';
import { Invitations } from '../../core/invitations';
import { Language } from '../../core/language';

/** Reminds the game master of what the players see in place of the map, and takes it off. */
@Component({
  selector: 'app-shown-now',
  template: `
    @if (invitations.showing().handout; as shown) {
      <p role="status" data-testid="shown-now">
        <strong>{{ t().handouts.playersSee(shown.name) }}</strong>
        {{ t().handouts.comesBack }}
      </p>
      <button
        type="button"
        class="button"
        data-testid="withdraw-now"
        (click)="invitations.withdraw()"
      >
        {{ t().handouts.withdraw }}
      </button>
    }
  `,
  styles: `
    @use 'tokens' as *;

    :host {
      display: flex;
      flex: 1;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: $space-1 $space-4;
    }
    p {
      line-height: 1.25;
    }
  `,
})
export class ShownNow {
  protected readonly t = inject(Language).texts;
  protected readonly invitations = inject(Invitations);
}
