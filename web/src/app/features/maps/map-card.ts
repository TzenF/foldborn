import { Component, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { Campaign, CombatMap } from '@rules/campaign';
import { Language } from '../../core/language';
import { BoardView } from '../../shared/board-view';

/** A map of the campaign, drawn small, that leads to the real one. */
@Component({
  selector: 'app-map-card',
  imports: [RouterLink, BoardView],
  template: `
    <a data-testid="map" [routerLink]="['/campaigns', campaign().id, 'maps', map().id]">
      <app-board-view [board]="map()" [pawns]="map().pawns" [creatures]="campaign().creatures" />
      <strong>{{ map().name }}</strong>
      <span class="soft">{{ note() ?? foes() }}</span>
    </a>
  `,
  styles: `
    @use 'tokens' as *;

    a {
      display: grid;
    }
    app-board-view {
      height: var(--height, 11rem);
      margin-bottom: $space-3;
      background: $color-black;
      outline: 4px solid $color-black;
    }
    a:hover app-board-view {
      outline-color: $color-hero;
    }
    strong {
      font: 400 #{$title-sm}/#{1.1} $font-title;
      overflow-wrap: anywhere;
    }
  `,
})
export class MapCard {
  readonly campaign = input.required<Campaign>();
  readonly map = input.required<CombatMap>();
  /** What to say under its name, instead of the enemies who wait there. */
  readonly note = input<string>();
  protected readonly t = inject(Language).texts;

  /** Counts the enemies waiting on the map, by name. */
  protected foes(): string {
    return this.campaign()
      .creatures.filter(({ side }) => side === 'foe')
      .map(({ id, name }) => ({
        name,
        count: this.map().pawns.filter((pawn) => pawn.creatureId === id).length,
      }))
      .filter(({ count }) => count)
      .map(({ name, count }) => `${name} × ${count}`)
      .join(', ');
  }
}
