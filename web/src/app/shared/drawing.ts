import { Component, computed, input } from '@angular/core';
import { type Element, isGround, isOnPicture } from '@rules/elements';
import { DRAWINGS, type Layer, PAPER } from './drawings';

/** The shapes of one element, in a cell of 100 by 100 units, to place inside any drawing. */
@Component({
  selector: '[appDrawing]',
  template: `
    @for (layer of layers(); track $index) {
      <svg:path
        [attr.d]="layer.d"
        [attr.fill]="layer.fill ?? 'none'"
        [attr.stroke]="layer.stroke"
        [attr.stroke-width]="layer.width"
        [attr.stroke-dasharray]="layer.dash"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
    }
  `,
})
export class Drawing {
  readonly layers = input.required<readonly Layer[]>();
}

/** An element outside a map: in the list of what can be drawn. A thing lies on a plain stone, a mark on paper. */
@Component({
  selector: 'app-element-icon',
  imports: [Drawing],
  template: `<svg viewBox="0 0 100 100" aria-hidden="true">
    <g appDrawing [layers]="layers()"></g>
  </svg>`,
  styles: `
    :host,
    svg {
      display: block;
      width: 100%;
    }
  `,
})
export class ElementIcon {
  readonly element = input.required<Element>();
  protected readonly layers = computed(() => {
    const element = this.element();
    const own = DRAWINGS[element][0]!;
    if (isOnPicture(element)) return [PAPER, ...own];
    return isGround(element) ? own : [...DRAWINGS.flagstone[2]!, ...own];
  });
}
