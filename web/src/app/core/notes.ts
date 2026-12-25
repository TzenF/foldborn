import { Injectable, inject, signal } from '@angular/core';
import type { Noted } from '@rules/cast';
import { Api } from './api';
import { Language, today } from './language';

/** Keeps what the reader is writing about each character, so that looking at another one loses nothing. */
@Injectable({ providedIn: 'root' })
export class Drafts {
  private readonly texts = signal<Readonly<Record<string, string>>>({});

  /** Reads what waits for a character. */
  of(creatureId: string): string {
    return this.texts()[creatureId] ?? '';
  }

  /** Remembers what is being written. */
  set(creatureId: string, text: string): void {
    this.texts.update((texts) => ({ ...texts, [creatureId]: text }));
  }
}

/** Adds dated notes to the characters. During a fight, another class makes them wait for their turn. */
@Injectable({ providedIn: 'root' })
export class Notes {
  private readonly api = inject(Api);
  private readonly language = inject(Language);

  /** Adds a note under the day it is. */
  add(creatureId: string, text: string): Promise<Noted> {
    return this.api.addNote(creatureId, this.language.day(today(), true), text);
  }
}
