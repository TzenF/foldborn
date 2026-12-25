import { Component, input } from '@angular/core';

/** A letter on its paper. The size of the words comes from where it is shown. */
@Component({
  selector: 'app-paper',
  template: `{{ text() }}`,
  styles: `
    @use 'tokens' as *;

    :host {
      display: block;
      padding: 1.1em 1.25em;
      background: $color-paper;
      color: $color-paper-ink;
      font-family: $font-title;
      font-weight: 400;
      line-height: 1.4;
      white-space: pre-line;
      overflow-wrap: anywhere;
    }
  `,
})
export class Paper {
  readonly text = input.required<string>();
}
