import { DOCUMENT, Injectable, computed, effect, inject, signal } from '@angular/core';
import { EN, FR } from './texts';

const KEY = 'foldborn-language';

/** Gives the day it is where the reader lives, as YYYY-MM-DD. */
export function today(now = new Date()): string {
  const parts = [now.getFullYear(), now.getMonth() + 1, now.getDate()];
  return parts.map((part) => `${part}`.padStart(2, '0')).join('-');
}

/** Holds the language of the interface: the one chosen, else the browser's, else English. */
@Injectable({ providedIn: 'root' })
export class Language {
  private readonly document = inject(DOCUMENT);
  private readonly window = this.document.defaultView;
  readonly code = signal<'en' | 'fr'>(this.initial());
  readonly texts = computed(() => (this.code() === 'fr' ? FR : EN));

  /** Keeps the page and the browser informed of the current language. */
  constructor() {
    effect(() => (this.document.documentElement.lang = this.code()));
  }

  /** Switches between English and French, and remembers it. */
  toggle(): void {
    this.code.update((code) => (code === 'fr' ? 'en' : 'fr'));
    this.window?.localStorage.setItem(KEY, this.code());
  }

  /** Writes a time of day the way the reader does. */
  time(date: Date): string {
    return new Intl.DateTimeFormat(this.code(), { timeStyle: 'short' }).format(date);
  }

  /** Writes a day the way the reader does, with its year when it is not this one, or when it is asked for. */
  day(date: string, withYear = false): string {
    const [year, month, day] = date.split('-').map(Number);
    const thisYear = !withYear && new Date().getFullYear() === year;
    return new Intl.DateTimeFormat(this.code(), {
      day: 'numeric',
      month: 'long',
      ...(thisYear ? {} : { year: 'numeric' }),
    }).format(new Date(year!, month! - 1, day));
  }

  /** Picks the language to start with. */
  private initial(): 'en' | 'fr' {
    const wanted = this.window?.localStorage.getItem(KEY) ?? this.window?.navigator.language ?? '';
    return wanted.startsWith('fr') ? 'fr' : 'en';
  }
}
