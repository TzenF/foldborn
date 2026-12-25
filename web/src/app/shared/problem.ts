import { Component, inject, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Language } from '../core/language';

/** Says why a page has nothing to show, and what to do about it. */
@Component({
  selector: 'app-problem',
  imports: [RouterLink],
  template: `
    @if (kind() === 'notFound') {
      <p role="alert" data-testid="problem">{{ t().notFound }}</p>
      <a class="button" routerLink="/">{{ t().allCampaigns }}</a>
    } @else {
      <p role="alert" data-testid="problem">{{ t().failed }}</p>
      <button type="button" class="button" data-testid="retry" (click)="retry.emit()">
        {{ t().retry }}
      </button>
    }
  `,
  styles: `
    :host {
      display: grid;
      justify-items: start;
      gap: 1rem;
      padding: 2rem 0;
    }
  `,
})
export class Problem {
  readonly kind = input.required<'failed' | 'notFound'>();
  readonly retry = output();
  protected readonly t = inject(Language).texts;
}
