import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';

/** What a page shows while its data comes: nothing yet, the data, or why there is none. */
export class Loaded<T> {
  readonly value = signal<T | null>(null);
  readonly problem = signal<'failed' | 'notFound' | null>(null);

  /** Runs a request and keeps its result or its failure. */
  async load(request: () => Promise<T>): Promise<void> {
    this.problem.set(null);
    try {
      this.value.set(await request());
    } catch (error) {
      const status = error instanceof HttpErrorResponse ? error.status : 0;
      // 400 is an address that is not even shaped like one of ours.
      this.problem.set(status === 404 || status === 400 ? 'notFound' : 'failed');
    }
  }
}
