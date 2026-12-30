import { Component, input } from '@angular/core';
import type { Power } from '@rules/sheet';

/** What someone can do besides attacking, written in full. */
@Component({
  selector: 'app-fight-powers',
  template: `
    @for (power of powers(); track $index) {
      <p data-testid="power">
        @if (power.name) {
          <strong>{{ power.name }}</strong>&ngsp;
        }
        {{ power.text }}
      </p>
    }
  `,
  styles: `
    @use 'tokens' as *;

    :host {
      display: grid;
      gap: $space-2;
      margin-bottom: $space-3;
      line-height: 1.25;
    }
    p {
      overflow-wrap: anywhere;
    }
  `,
})
export class Powers {
  readonly powers = input.required<readonly Power[]>();
}
