import { DestroyRef, effect, inject } from '@angular/core';
import { Title } from '@angular/platform-browser';

/** What the tab says while no page has named it. */
const APP = 'Foldborn';

/** Writes the title of the tab, and writes it again when its words change; `null` leaves it to another part of the page. */
export function writeTab(words: () => string | null): void {
  const title = inject(Title);
  effect(() => {
    const text = words();
    if (text) title.setTitle(text);
  });
  inject(DestroyRef).onDestroy(() => title.setTitle(APP));
}

/**
 * Names the tab after a page, then after its campaign. The players can read the tabs when the screen is turned towards
 * them: never give the name of a chapter, of an enemy or of a map.
 */
export function nameTab(
  page: () => string | null,
  campaign: () => { readonly name: string } | null | undefined = () => null,
): void {
  writeTab(() => {
    const name = page();
    return name && `${name} | ${campaign()?.name || APP}`;
  });
}
