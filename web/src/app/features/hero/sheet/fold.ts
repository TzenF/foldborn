import { Component, input, output } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { RouterLink } from '@angular/router';
import type { Folded } from './folded';

/** One line of the sheet on a phone: a part and what matters in it. A touch opens it, or leads to its page. */
@Component({
  selector: 'app-fold',
  imports: [NgTemplateOutlet, RouterLink],
  template: `
    <h2>
      @if (link(); as path) {
        <a
          class="row to"
          [attr.data-testid]="'fold-' + fold().part"
          [routerLink]="path"
          queryParamsHandling="preserve"
        >
          <ng-container [ngTemplateOutlet]="words" />
        </a>
      } @else {
        <button
          type="button"
          class="row"
          [attr.data-testid]="'fold-' + fold().part"
          [attr.aria-expanded]="isOpen()"
          (click)="toggled.emit()"
        >
          <ng-container [ngTemplateOutlet]="words" />
        </button>
      }
    </h2>
    <ng-template #words>
      <span class="title">{{ fold().title }}</span>
      <span class="summary">{{ fold().summary }}</span>
      <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 5l6 6 6-6" /></svg>
    </ng-template>
  `,
  styles: `
    @use 'tokens' as *;
    :host {
      display: block;
    }
    .row {
      display: grid;
      grid-template-columns: minmax(0, 1fr) auto;
      align-items: center;
      gap: 0 $space-3;
      width: 100%;
      min-height: $control-lg;
      padding: $space-2 $gutter;
      border: 0;
      border-bottom: $line solid $color-ground;
      background: none;
      color: $color-text;
      font: 400 1.4375rem/1.15 $font-title;
      text-align: left;
      cursor: pointer;
    }
    .summary {
      grid-row: 2;
      overflow: hidden;
      color: $color-soft;
      font: 400 #{$text-sm}/#{1.25} $font-body;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    svg {
      grid-area: 1 / 2 / 3;
      width: 1rem;
      fill: none;
      stroke: currentColor;
      stroke-width: 2.4;
    }
    [aria-expanded='true'] svg {
      transform: rotate(180deg);
    }
    .to svg {
      transform: rotate(-90deg);
    }
  `,
})
export class Fold {
  readonly fold = input.required<Folded>();
  readonly isOpen = input(false);
  /** The page of this part, when it has its own. */
  readonly link = input<string>();
  readonly toggled = output<void>();
}
