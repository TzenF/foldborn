import { Injectable, signal } from '@angular/core';

/** Tells whether the window is as narrow as a phone held upright: a long page is then folded. */
@Injectable({ providedIn: 'root' })
export class Narrow {
  private readonly query = window.matchMedia?.('(max-width: 44.99rem)');
  private readonly matches = signal(!!this.query?.matches);
  /** Follows the window, when it is resized or when the phone is turned. */
  readonly is = this.matches.asReadonly();

  /** Listens to the window. */
  constructor() {
    this.query?.addEventListener('change', ({ matches }) => this.matches.set(matches));
  }
}
