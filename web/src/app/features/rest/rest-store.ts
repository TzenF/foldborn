import { HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import type { Creature, RestSave } from '@rules/campaign';
import { type Rest, type Rested, beforeRest } from '@rules/rest';
import { Api } from '../../core/api';

/** The last rest taken, with what gives every sheet back as it was. */
interface Taken {
  readonly campaignId: string;
  readonly rest: Rest;
  readonly names: readonly string[];
  /** The whole group rested. */
  readonly isAll: boolean;
  readonly before: readonly RestSave[];
}

/** Takes a rest, and remembers it until the application is closed, to undo it from the page of the session. */
@Injectable({ providedIn: 'root' })
export class RestStore {
  private readonly api = inject(Api);
  readonly taken = signal<Taken | null>(null);

  /** Writes the rest of these characters, all at once; tells what went wrong, if anything did. */
  async take(
    campaignId: string,
    rest: Rest,
    group: readonly { readonly hero: Creature; readonly after: Rested }[],
    isAll: boolean,
  ): Promise<'outdated' | 'failed' | null> {
    try {
      const heroes = group.map(({ hero: { id, version }, after }) => ({ id, version, ...after }));
      const saved = await this.api.rest(campaignId, heroes);
      const versions = new Map(saved.heroes.map(({ id, version }) => [id, version]));
      this.taken.set({
        ...{ campaignId, rest, isAll },
        names: group.map(({ hero }) => hero.name),
        before: group.map(({ hero: { id, version, sheet } }) => ({
          ...{ id, version: versions.get(id) ?? version },
          ...beforeRest(sheet),
        })),
      });
      return null;
    } catch (error) {
      return problemOf(error);
    }
  }

  /** Gives every sheet back as it was before the last rest. */
  async undo(): Promise<'outdated' | 'failed' | null> {
    const taken = this.taken();
    if (!taken) return null;
    try {
      await this.api.rest(taken.campaignId, taken.before);
      this.taken.set(null);
      return null;
    } catch (error) {
      const problem = problemOf(error);
      // What someone changed since is worth more than going back.
      if (problem === 'outdated') this.taken.set(null);
      return problem;
    }
  }
}

/** Tells a sheet changed elsewhere from a server that does not answer. */
function problemOf(error: unknown): 'outdated' | 'failed' {
  const status = error instanceof HttpErrorResponse ? error.status : 0;
  return status === 409 || status === 404 ? 'outdated' : 'failed';
}
