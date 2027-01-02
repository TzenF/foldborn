import { Injectable, signal } from '@angular/core';

/** Remembers what the reader asked to see on the page that opens, for the element that shows it (shared/place.ts). */
@Injectable({ providedIn: 'root' })
export class FoundPlace {
  readonly wanted = signal<string | null>(null);
  /** What was just added from another page, for the page that opens to say it. */
  readonly added = signal<string | null>(null);
}
