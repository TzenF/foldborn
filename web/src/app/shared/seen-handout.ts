import { Component, ElementRef, afterRenderEffect, computed, inject, input } from '@angular/core';
import type { SeenHandout } from '@rules/handouts';
import { fileUrl } from '../core/api';
import { Language } from '../core/language';
import { Paper } from './paper';

/** From how many letters the words must be smaller, twice. */
const LONG = 380;
const VERY_LONG = 1100;

/** A picture or a letter that fills the screen, on black, with nothing around. */
@Component({
  selector: 'app-seen-handout',
  imports: [Paper],
  template: `
    @if (handout().imageId; as id) {
      <img data-testid="shown-picture" [src]="fileUrl(id)" [alt]="t().handouts.alt" />
    } @else {
      <app-paper data-testid="shown-letter" [class]="length()" [text]="handout().text" />
    }
  `,
  styles: `
    @use 'tokens' as *;

    :host {
      position: relative;
      display: grid;
      width: 100%;
      height: 100%;
      background: $color-black;
      overflow-y: auto;
    }
    img {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      object-fit: contain;
    }
    // A letter too long for the screen keeps its beginning in sight, and scrolls.
    app-paper {
      width: min(100% - #{$space-6}, 60rem);
      margin: auto;
      font-size: var(--letter, $letter);
      &.long {
        font-size: var(--letter, $letter-long);
      }
      &.very-long {
        font-size: var(--letter, $letter-very-long);
      }
    }
  `,
})
export class SeenHandoutView {
  readonly handout = input.required<SeenHandout>();
  protected readonly t = inject(Language).texts;
  protected readonly fileUrl = fileUrl;
  protected readonly length = computed(() => {
    const { length } = this.handout().text;
    return length > VERY_LONG ? 'very-long' : length > LONG ? 'long' : '';
  });

  /** Starts each letter from its beginning, even after a long one that was scrolled. */
  constructor() {
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    afterRenderEffect(() => {
      this.handout();
      host.scrollTop = 0;
    });
  }
}
