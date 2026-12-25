import { Component, input } from '@angular/core';
import { type Look, PawnToken } from './pawn';

/** The pawn of a creature outside a map: in a list, or in a form. */
@Component({
  selector: 'app-creature-token',
  imports: [PawnToken],
  template: `<svg viewBox="-46 -46 92 92" aria-hidden="true">
    <g appPawn [look]="look()"></g>
  </svg>`,
  styles: `
    :host,
    svg {
      display: block;
      width: 100%;
    }
  `,
})
export class CreatureToken {
  readonly look = input.required<Look>();
}
