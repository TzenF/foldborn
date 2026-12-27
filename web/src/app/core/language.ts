import { DOCUMENT, Injectable, computed, effect, inject, signal } from '@angular/core';
import { storageOf } from './storage';
import { EN, FR } from './texts';

const KEY = 'foldborn-language';

/** Gives the day it is where the reader lives, as YYYY-MM-DD. */
export function today(now = new Date()): string {
  const parts = [now.getFullYear(), now.getMonth() + 1, now.getDate()];
  return parts.map((part) => `${part}`.padStart(2, '0')).join('-');
}

/** Until this hour, what is noted still belongs to the evening before. */
const DAWN = 5;

/** Gives the day of the session being played: a game that goes on after midnight stays on its day. */
export function sessionDay(now = new Date()): string {
  const then = new Date(now);
  then.setHours(then.getHours() - DAWN);
  return today(then);
}

/** Writes a day in one language. */
function write(code: string, date: string, withYear: boolean): string {
  const [year, month, day] = date.split('-').map(Number);
  return new Intl.DateTimeFormat(code, {
    day: 'numeric',
    month: 'long',
    ...(withYear && { year: 'numeric' }),
  }).format(new Date(year!, month! - 1, day));
}

/** Writes a day in every way the notes may have it, whatever the language was when they were written. */
export function daysOf(date: string): string[] {
  return ['en', 'fr'].map((code) => write(code, date, true));
}

/** Holds the language of the interface: the one chosen, else the browser's, else English. */
@Injectable({ providedIn: 'root' })
export class Language {
  private readonly document = inject(DOCUMENT);
  private readonly window = this.document.defaultView;
  private readonly storage = storageOf(this.window);
  readonly code = signal<'en' | 'fr'>(this.initial());
  readonly texts = computed(() => (this.code() === 'fr' ? FR : EN));

  /** Keeps the page and the browser informed of the current language. */
  constructor() {
    effect(() => (this.document.documentElement.lang = this.code()));
  }

  /** Switches between English and French, and remembers it. */
  toggle(): void {
    this.code.update((code) => (code === 'fr' ? 'en' : 'fr'));
    this.storage?.setItem(KEY, this.code());
  }

  /** Writes a time of day the way the reader does. */
  time(date: Date): string {
    return new Intl.DateTimeFormat(this.code(), { timeStyle: 'short' }).format(date);
  }

  /** Writes a day the way the reader does, with its year when it is not this one, or when it is asked for. */
  day(date: string, withYear = false): string {
    return write(this.code(), date, withYear || !date.startsWith(`${new Date().getFullYear()}-`));
  }

  /** Picks the language to start with. */
  private initial(): 'en' | 'fr' {
    const wanted = this.storage?.getItem(KEY) ?? this.window?.navigator.language ?? '';
    return wanted.startsWith('fr') ? 'fr' : 'en';
  }
}
