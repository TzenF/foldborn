import { Component, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Language } from '../core/language';

/** Leads back to the map or to the fight that the reader left to look something up. */
@Component({
  selector: 'app-way-back',
  imports: [RouterLink],
  template: `
    <a
      class="button"
      data-testid="way-back"
      [routerLink]="
        fight()
          ? ['/campaigns', campaignId(), 'maps', map(), 'fight']
          : ['/campaigns', campaignId(), 'maps', map()]
      "
      [queryParams]="{ pawn: pawn() }"
    >
      {{ !fight() ? t().backToMap : fight() === 'explore' ? t().fight.explore : t().fight.resume }}
    </a>
  `,
})
export class WayBack {
  readonly campaignId = input.required<string>();
  readonly map = input.required<string>();
  /** Set when that map is being played: `explore` while nobody has a turn. */
  readonly fight = input<string>();
  /** The pawn that was chosen there. */
  readonly pawn = input<string>();
  protected readonly t = inject(Language).texts;
}
