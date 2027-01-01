import { Component, booleanAttribute, computed, input } from '@angular/core';
import { excerptOf, piecesOf } from '@rules/search';
import type { Span } from '@rules/words';

/** A text with the words found in gold: whole, or only a few words around the first one. */
@Component({
  selector: 'app-marked',
  template: `@for (piece of pieces(); track $index) {
    @if (piece.isFound) {
      <mark>{{ piece.text }}</mark>
    } @else {
      <ng-container>{{ piece.text }}</ng-container>
    }
  }`,
  styles: `
    @use 'tokens' as *;

    mark {
      background: none;
      color: var(--mark, $color-hero);
      font-weight: 700;
    }
  `,
})
export class Marked {
  readonly text = input.required<string>();
  readonly spans = input.required<readonly Span[]>();
  readonly isShort = input(false, { transform: booleanAttribute });
  protected readonly pieces = computed(() =>
    (this.isShort() ? excerptOf : piecesOf)(this.text(), this.spans()),
  );
}
