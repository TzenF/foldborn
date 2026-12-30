import type { Data } from '@demo/data';
import type { Keeper, Outcome } from '@demo/keeper';

const NAME = 'foldborn-demo';
/** To raise when the data of the demo changes shape: what visitors had kept is then replaced. */
const VERSION = 2;
const LOOK = 'look';

/** Waits for the answer to one request. */
function answerOf<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

/** Opens the database of the browser, or fails when the reader's settings refuse it. */
export function openDatabase(): Promise<IDBDatabase> {
  const request = indexedDB.open(NAME, VERSION);
  request.onupgradeneeded = () => {
    const base = request.result;
    for (const store of [...base.objectStoreNames]) base.deleteObjectStore(store);
    for (const store of ['data', 'files', 'signs']) base.createObjectStore(store);
  };
  return new Promise((resolve, reject) => {
    request.onblocked = () => reject(new Error('Another window keeps an older demo open'));
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      request.result.onversionchange = () => request.result.close();
      resolve(request.result);
    };
  });
}

/** Keeps what the visitor changes in their own browser, shared by every window of the demo. */
export class BrowserKeeper implements Keeper {
  /** Keeps one campaign book per language, begun with what `begin` gives. */
  constructor(
    private readonly base: IDBDatabase,
    private readonly language: string,
    private readonly begin: () => Promise<Data>,
  ) {}

  /** Lends the data to some work. One request to the database holds it from end to end: the other windows wait. */
  async use<T extends Outcome>(work: (data: Data) => T): Promise<T> {
    for (;;) {
      const outcome = await this.attempt(work);
      if (outcome) return outcome;
      await this.fill(await this.begin());
    }
  }

  /** Remembers that the window of the players just asked what is new. */
  async look(): Promise<void> {
    await answerOf(this.open('signs', 'readwrite').put(Date.now(), LOOK));
  }

  /** Tells when the window of the players last asked. */
  async lastLook(): Promise<number> {
    return (await answerOf<number | undefined>(this.open('signs').get(LOOK))) ?? 0;
  }

  /** Reads a file kept with the data. */
  async file(id: string): Promise<Uint8Array | null> {
    const file = this.open('files').get(id) as IDBRequest<Uint8Array | undefined>;
    return (await answerOf(file)) ?? null;
  }

  /** Forgets everything, in both languages: the next request starts from the beginning. */
  async forget(): Promise<void> {
    const change = this.base.transaction(['data', 'files'], 'readwrite');
    change.objectStore('files').clear();
    await answerOf(change.objectStore('data').clear());
  }

  /** Does some work on the data, or nothing when there is none yet. */
  private attempt<T extends Outcome>(work: (data: Data) => T): Promise<T | null> {
    return new Promise((resolve, reject) => {
      const change = this.base.transaction(['data', 'files'], 'readwrite');
      const store = change.objectStore('data');
      let outcome: T | null = null;
      let failure: unknown;
      change.oncomplete = () => resolve(outcome);
      change.onabort = () => reject(failure ?? change.error);
      const asked = store.get(this.language) as IDBRequest<Data | undefined>;
      asked.onsuccess = () => {
        const data = asked.result;
        if (!data) return;
        try {
          outcome = work(data);
          if (outcome.keep) store.put(data, this.language);
          const { file } = outcome;
          if (file) change.objectStore('files').put(file.content, file.id);
        } catch (error) {
          failure = error;
          change.abort();
        }
      };
    });
  }

  /** Puts the first data, unless another window did it meanwhile. */
  private async fill(data: Data): Promise<void> {
    const store = this.open('data', 'readwrite');
    if (!(await answerOf(store.count(this.language))))
      await answerOf(store.put(data, this.language));
  }

  /** Opens one part of the database. */
  private open(store: string, mode: IDBTransactionMode = 'readonly'): IDBObjectStore {
    return this.base.transaction(store, mode).objectStore(store);
  }
}
