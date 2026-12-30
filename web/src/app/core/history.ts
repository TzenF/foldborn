import { computed, signal } from '@angular/core';
import type { Autosave } from './autosave';

const MAX_UNDO = 200;

/** Saves something after each action, and goes back one action at a time. */
export class History<T> {
  private readonly past = signal<readonly T[]>([]);
  readonly canUndo = computed(() => this.past().length > 0);

  /** Keeps the past of what is being saved. */
  constructor(private readonly save: Autosave<T>) {}

  /** Forgets the past, when something else has just been read. */
  forget(): void {
    this.past.set([]);
  }

  /** Accepts the result of an action; an action that changed nothing leaves no trace. */
  commit(next: T): void {
    const previous = this.save.current();
    if (next === previous) return;
    this.past.update((past) => [...past, previous].slice(-MAX_UNDO));
    this.save.commit(next);
  }

  /** Goes back to what was there before the last action; what must not come back can be tidied up. */
  undo(tidy: (previous: T) => T = (previous) => previous): void {
    const previous = this.past().at(-1);
    if (previous === undefined) return;
    this.past.update((past) => past.slice(0, -1));
    this.save.commit(tidy(previous));
  }
}
