import { DestroyRef, type ElementRef, Injector, afterNextRender, inject } from '@angular/core';

/** Finds an element of the page, if it is there. */
type Find = () => ElementRef<HTMLElement> | undefined;

/**
 * Gives a component a way to put the cursor where the reader goes on: in the field that has just opened, or back on the
 * button that opened it. Left alone, the cursor goes back to the top of the page with the button that disappears.
 */
export function cursor(): (find: Find) => void {
  const injector = inject(Injector);
  const page = inject(DestroyRef);
  return (find) => {
    if (page.destroyed) return; // the reader left while something was being saved
    afterNextRender(
      () => {
        const element = find()?.nativeElement;
        element?.focus({ preventScroll: true });
        if (!element || element instanceof HTMLButtonElement) return; // a button never makes the page jump
        // The whole form when it fits, so that its own button is on screen too; the field in any case.
        for (const part of [element.closest('form'), element])
          part?.scrollIntoView?.({ block: 'nearest' });
      },
      { injector },
    );
  };
}
