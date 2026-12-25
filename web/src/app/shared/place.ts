import { Directive, ElementRef, effect, inject, input, signal } from '@angular/core';
import { FoundPlace } from '../core/found-place';

/** Names a place of a page. When the reader comes for it, the page scrolls there and the place lights up. */
@Directive({ selector: '[appPlace]', host: { '[class.found-place]': 'isFound()' } })
export class Place {
  readonly appPlace = input.required<string>();
  protected readonly isFound = signal(false);

  /** Waits for the reader to ask for this place. */
  constructor() {
    const found = inject(FoundPlace);
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    effect(() => {
      if (found.wanted() !== this.appPlace()) return;
      found.wanted.set(null);
      this.isFound.set(true);
      // Once the page has its height: a long text grows with what it holds.
      setTimeout(() => {
        const isTall = host.offsetHeight > window.innerHeight * 0.8;
        host.scrollIntoView?.({ block: isTall ? 'start' : 'center' });
        const field = host.matches('button, input, textarea')
          ? host
          : host.querySelector<HTMLElement>('textarea, input, button');
        field?.focus({ preventScroll: true });
      });
    });
  }
}
