import { Component, computed, input } from '@angular/core';
import type { Color, Creature, Side } from '@rules/campaign';
import { fileUrl } from '../core/api';

export const GROUNDS: Record<Color, string> = {
  rust: '#8e3b1e',
  moss: '#1f6a4c',
  blue: '#3a4fa3',
  violet: '#6a3a8e',
  plum: '#7a1f4a',
  olive: '#4c5a1c',
  teal: '#14707a',
  night: '#23253f',
};

/** The circle of a pawn: gold for the players, red for the enemies, pale blue for the others. */
export const RINGS: Record<Side, string> = { hero: '#ffc24a', foe: '#d23b2a', other: '#acd3de' };

/** What is needed to draw a creature. Its sheet has no say in it. */
export type Look = Pick<Creature, 'side' | 'figure' | 'color' | 'imageId'>;

/** The round pawn of a creature, 100 units wide and centred on zero, to place inside any drawing. */
@Component({
  selector: '[appPawn]',
  template: `
    <svg:circle r="42" [attr.fill]="ground()" [attr.stroke]="ring()" stroke-width="6" />
    @if (look().imageId; as id) {
      <svg:image [attr.href]="url(id)" x="-39.5" y="-39.5" width="79" height="79" />
    } @else {
      <svg:use
        [attr.href]="'/figures.svg#' + look().figure"
        x="-31"
        y="-33"
        width="62"
        height="62"
        style="color: #fff1d6"
      />
    }
  `,
})
export class PawnToken {
  readonly look = input.required<Look>();
  protected readonly url = fileUrl;
  protected readonly ring = computed(() => RINGS[this.look().side]);
  protected readonly ground = computed(() => {
    const { side, color } = this.look();
    return side === 'hero' ? GROUNDS[color] : side === 'foe' ? '#1a0e0c' : '#23566a';
  });
}
