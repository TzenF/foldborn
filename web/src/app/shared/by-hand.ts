import { Component, inject, input, output } from '@angular/core';
import { Language } from '../core/language';

/** The tools that show a part of the map to the players or hide it again, whatever their pawns see. */
@Component({
  selector: 'app-by-hand',
  template: `
    <div>
      @for (shown of [true, false]; track shown) {
        <button
          type="button"
          class="button"
          [attr.data-testid]="shown ? 'uncover' : 'cover'"
          [attr.aria-pressed]="tool() === shown"
          (click)="used.emit(shown)"
        >
          {{ shown ? t().explore.uncover : t().explore.cover }}
        </button>
      }
    </div>
    <ng-content />
    <button type="button" class="link" data-testid="cover-all" (click)="covered.emit()">
      {{ t().explore.coverAll }}
    </button>
  `,
  styles: `
    @use 'tokens' as *;

    :host {
      display: grid;
      gap: $space-2;
    }
    div {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: $space-2;
    }
    .button {
      padding: 0 $space-2;
    }
    [aria-pressed='true'] {
      --face: #{$color-hero};
      color: $color-ink;
    }
  `,
})
export class ByHand {
  /** True while cells are being uncovered, false while they are being hidden, nothing otherwise. */
  readonly tool = input<boolean | null>(null);
  readonly used = output<boolean>();
  readonly covered = output();
  protected readonly t = inject(Language).texts;
}
