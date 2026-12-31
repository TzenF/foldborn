import { type Data, noData } from './data.ts';

/** What came out of a request: whether the changes made to the data are kept, and a file to keep with them. */
export interface Outcome {
  readonly keep: boolean;
  readonly file?: { readonly id: string; readonly content: Uint8Array };
}

/** Where the demo keeps what the visitor changes. */
export interface Keeper {
  /** Lends the data to some work; every other window waits, and what the work changed is kept only if it says so. */
  use<T extends Outcome>(work: (data: Data) => T): Promise<T>;
  /** Remembers that the window of the players just asked what is new. */
  look(): Promise<void>;
  /** Tells when the window of the players last asked. */
  lastLook(): Promise<number>;
  /** Reads a file kept with the data. */
  file(id: string): Promise<Uint8Array | null>;
}

/** Keeps everything until the page is closed: for the tests, and for a browser that refuses to store anything. */
export class MemoryKeeper implements Keeper {
  readonly files = new Map<string, Uint8Array>();
  private data: Data;
  private looked = 0;

  /** Starts from some data. */
  constructor(data: Data = noData()) {
    this.data = data;
  }

  /** Lends a copy of the data: what is refused changes nothing. */
  async use<T extends Outcome>(work: (data: Data) => T): Promise<T> {
    const copy = structuredClone(this.data);
    const outcome = work(copy);
    if (!outcome.keep) return outcome;
    this.data = copy;
    if (outcome.file) this.files.set(outcome.file.id, outcome.file.content);
    for (const id of this.files.keys())
      if (![...copy.files, ...copy.pictures].some((kept) => kept.id === id)) this.files.delete(id);
    return outcome;
  }

  /** Remembers that the window of the players just asked what is new. */
  async look(): Promise<void> {
    this.looked = Date.now();
  }

  /** Tells when the window of the players last asked. */
  async lastLook(): Promise<number> {
    return this.looked;
  }

  /** Reads a file kept with the data. */
  async file(id: string): Promise<Uint8Array | null> {
    return this.files.get(id) ?? null;
  }
}
