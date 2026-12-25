import { Component, inject, input } from '@angular/core';
import { Language } from '../../core/language';

/** Says that the computer does not answer, and that there is nothing to do. */
@Component({
  selector: 'app-lost',
  template: `
    <p role="alert" data-testid="lost">
      <strong>{{ t().table.lost }}</strong>
      {{ hasPicture() ? t().table.lostHelp : t().table.neverFound }}
    </p>
  `,
  styles: `
    @use 'tokens' as *;

    p {
      position: fixed;
      inset: auto 0 0;
      padding: $space-4 $space-6;
      border-top: 4px solid $color-hero;
      background: $color-black;
      font-size: $text-lg;
      line-height: 1.3;
    }
    strong {
      display: block;
    }
    @media (max-width: $phone), (max-height: $flat) {
      p {
        padding: $space-3 $space-4;
        font-size: $text-md;
      }
    }
  `,
})
export class Lost {
  /** Something is still on the screen, from before the cut. */
  readonly hasPicture = input.required<boolean>();
  protected readonly t = inject(Language).texts;
}
