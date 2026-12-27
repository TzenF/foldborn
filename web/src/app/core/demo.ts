import { InjectionToken, type Signal, type Type } from '@angular/core';

/** What the online demo changes in the pages, because it has neither a server nor a real table. */
export interface Demo {
  /** The words that take the place of the invitation: no phone can reach a browser. */
  readonly noPhones: Signal<string>;
  /** The words that take the place of the safety copy. */
  readonly noCopies: Signal<string>;
  /** What guides a first turn in the fight of this map, if anything does. */
  tips(mapId: string): Type<unknown> | null;
}

/** The online demo, or nothing: Foldborn at home knows nothing else about it. */
export const DEMO = new InjectionToken<Demo | null>('demo', { factory: () => null });
