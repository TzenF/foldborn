import { Component, computed, input } from '@angular/core';
import type { ItemKind } from '@rules/truth';

/** A shape on a tile of 48 by 48 units. */
const WAND = 'M33 4L36 12L44 15L36 18L33 26L30 18L22 15L30 12ZM25 20L29 24L10 44L5 39Z';
const SHAPES: Readonly<Record<ItemKind, string>> = {
  armor: 'M14 8L24 12L34 8L42 16L37 24V40H11V24L6 16Z',
  weapon: 'M40 4L42 6L41 14L21 34L26 39L22 43L16 37L9 44L4 39L11 32L5 26L9 22L14 27L34 7Z',
  ring: 'M18 4H30L34 10L28 16C37 18 42 24 42 31C42 40 34 46 24 46C14 46 6 40 6 31C6 24 11 18 20 16L14 10ZM24 21C17 21 12 25 12 31C12 37 17 41 24 41C31 41 36 37 36 31C36 25 31 21 24 21Z',
  potion: 'M18 4H30V9H28V18L39 36C42 41 39 45 34 45H14C9 45 6 41 9 36L20 18V9H18Z',
  wand: WAND,
  rod: WAND,
  staff: WAND,
  scroll:
    'M10 6H36C40 6 42 9 42 12V16H36V38C36 42 33 44 30 44H8C5 44 4 41 4 38V35H10ZM16 14V17H31V14ZM16 21V24H31V21ZM16 28V31H27V28Z',
  wondrous: 'M24 3L29 18L44 24L29 30L24 45L19 30L4 24L19 18Z',
  plain:
    'M16 14V10C16 6 20 4 24 4C28 4 32 6 32 10V14H40L44 42H4L8 14ZM20 14H28V10C28 8 26 8 24 8C22 8 20 8 20 10Z',
};

/** What an object looks like in a list: a sword, a flask, a ring. */
@Component({
  selector: 'app-item-icon',
  template: `
    <svg viewBox="0 0 48 48" aria-hidden="true">
      <path class="tile" d="M7 0H48V41L41 48H0V7Z" />
      <g transform="translate(8.5 8.5) scale(0.645)">
        <path fill-rule="evenodd" [attr.d]="shape()" />
        @if (kind() === 'potion') {
          <path class="red" d="M15 32H33L36 38C37 40 36 41 34 41H14C12 41 11 40 12 38Z" />
        }
      </g>
    </svg>
  `,
  styles: `
    @use 'tokens' as *;

    :host {
      display: block;
      flex: none;
      width: $control-sm;
    }
    svg {
      display: block;
      width: 100%;
      fill: $color-text;
    }
    .tile {
      fill: $color-ground;
    }
    .red {
      fill: $color-foe;
    }
  `,
})
export class ItemIcon {
  readonly kind = input.required<ItemKind>();
  protected readonly shape = computed(() => SHAPES[this.kind()]);
}
