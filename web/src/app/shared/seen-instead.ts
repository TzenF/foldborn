import { Component, input } from '@angular/core';
import type { TableView } from '@rules/invitation';
import { SeenHandoutView } from './seen-handout';
import { SeenShopView } from './seen-shop';

/** What the players see in place of the map: a picture, a letter or a shop. */
export type Instead = Extract<TableView, { readonly kind: 'handout' | 'shop' }>;

/** Finds what covers the map, if anything does. */
export function insteadOf(table: TableView | null): Instead | null {
  return table?.kind === 'handout' || table?.kind === 'shop' ? table : null;
}

/** Fills the screen with what the players see in place of the map. */
@Component({
  selector: 'app-seen-instead',
  imports: [SeenHandoutView, SeenShopView],
  template: `
    @let seen = what();
    @if (seen.kind === 'handout') {
      <app-seen-handout [handout]="seen.handout" />
    } @else {
      <app-seen-shop [shop]="seen.shop" />
    }
  `,
  styles: `
    :host {
      display: block;
      height: 100%;
    }
  `,
})
export class SeenInstead {
  readonly what = input.required<Instead>();
}
