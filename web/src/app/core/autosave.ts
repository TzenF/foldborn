import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import type { Campaign, CampaignContent, Creature } from '@rules/campaign';
import type { Chapter } from '@rules/story';
import type { Api, Versioned } from './api';

/** `nameless` waits for the reader: nothing can be saved without a name. */
export type SaveStatus = 'saved' | 'saving' | 'nameless' | 'failed' | 'outdated';

const RETRY_DELAY = 2000;
/** Lets a few letters gather before sending them. */
export const TYPING_DELAY = 400;

/** Holds something being edited and keeps the database up to date after each change. */
export abstract class Autosave<T> {
  private readonly latest;
  readonly current;
  readonly status = signal<SaveStatus>('saved');
  /** When the database last accepted a change made on this page. */
  readonly savedAt = signal<Date | null>(null);
  private version = 0;
  private stored: T;
  private saving = Promise.resolve();
  private running = false;
  private hurry: () => void = () => undefined;
  private closed = false;

  /** Starts from a value, already saved or still empty. */
  constructor(
    value: T,
    private readonly delay = 0,
  ) {
    this.latest = signal(value);
    this.current = this.latest.asReadonly();
    this.stored = value;
  }

  /** Sends a value to the database, which answers with its new version. */
  protected abstract send(version: number, value: T): Promise<Versioned>;

  /** Starts again from what was just read. */
  open(version: number, value: T): void {
    this.version = version;
    this.stored = value;
    this.latest.set(value);
    this.status.set('saved');
  }

  /** Accepts a change and saves it, unless a save is running: that one will pick it up by itself. */
  commit(next: T): void {
    if (next === this.latest()) return;
    this.latest.set(next);
    if (this.status() === 'outdated') return;
    if (!this.running) this.saving = this.run();
  }

  /** Sends what is waiting, and tells whether everything is in the database. */
  async settled(): Promise<boolean> {
    this.hurry();
    if (this.status() === 'saving') await this.saving;
    return this.status() === 'saved';
  }

  /** Stops trying to save, once the page is gone. */
  close(): void {
    this.closed = true;
    this.hurry();
  }

  /**
   * Saves one value after the other until the database has the latest. It says it stopped in the same breath as its
   * last check: a change made just after starts it again, instead of being forgotten.
   */
  private async run(): Promise<void> {
    this.running = true;
    try {
      while (this.stored !== this.latest() && !this.closed) {
        if (this.status() !== 'failed') this.status.set('saving');
        if (this.delay) await this.pause(this.delay);
        const sent = this.latest();
        if (isNameless(sent)) return this.status.set('nameless');
        try {
          this.version = (await this.send(this.version, sent)).version;
          this.stored = sent;
          this.savedAt.set(new Date());
          this.status.set(sent === this.latest() ? 'saved' : 'saving');
        } catch (error) {
          const refusal = error instanceof HttpErrorResponse ? error.status : 0;
          // 404: someone threw it away in another window.
          if (refusal === 409 || refusal === 404) return this.status.set('outdated');
          this.status.set('failed');
          await this.pause(RETRY_DELAY);
        }
      }
      if (this.stored === this.latest()) this.status.set('saved');
    } finally {
      this.running = false;
    }
  }

  /** Waits, unless someone is in a hurry. */
  private pause(delay: number): Promise<void> {
    return new Promise((resolve) => {
      const timer = setTimeout(resolve, delay);
      this.hurry = () => {
        clearTimeout(timer);
        resolve();
      };
    });
  }
}

/** Tells whether something that needs a name has none. */
function isNameless(value: unknown): boolean {
  return (
    typeof value === 'object' && value !== null && 'name' in value && !String(value.name).trim()
  );
}

/** Edits a campaign, which is created the first time it is saved when it has no id yet. */
export class CampaignSave extends Autosave<CampaignContent> {
  readonly id = signal('');

  /** Starts from a new campaign, or from one to read. */
  constructor(
    private readonly api: Api,
    start: CampaignContent,
  ) {
    super(start, TYPING_DELAY);
  }

  /** Saves the campaign, or creates it. */
  protected override async send(version: number, content: CampaignContent): Promise<Versioned> {
    if (this.id()) return this.api.saveCampaign(this.id(), version, content);
    const created = await this.api.addCampaign(content);
    this.id.set(created.id);
    return created;
  }

  /** Continues from a campaign just read. */
  read(campaign: Campaign): void {
    this.id.set(campaign.id);
    this.open(campaign.version, campaign);
  }

  /** Changes a part of the campaign. */
  change(part: Partial<CampaignContent>): void {
    this.commit({ ...this.current(), ...part });
  }
}

/** Edits a creature, which is added to its campaign the first time it is saved when it has no id yet. */
export class CreatureSave extends Autosave<Creature> {
  readonly id;
  private first;

  /** Starts from a creature just read, or from one that only exists on the page. */
  constructor(
    private readonly api: Api,
    private readonly campaignId: string,
    creature: Creature,
  ) {
    super(creature, TYPING_DELAY);
    this.id = signal(creature.id);
    this.first = creature.version;
  }

  /** Saves the creature, after adding it if it is new. */
  protected override async send(version: number, content: Creature): Promise<Versioned> {
    if (!this.id()) {
      const created = await this.api.addCreature(this.campaignId, content);
      this.id.set(created.id);
      this.first = created.version;
    }
    return this.api.saveCreature(this.id(), Math.max(version, this.first), content);
  }

  /** Changes a part of the creature. */
  change(part: Partial<Creature>): void {
    this.commit({ ...this.current(), ...part });
  }
}

/** Edits a chapter. */
export class ChapterSave extends Autosave<Chapter> {
  /** Starts from a chapter just read. */
  constructor(
    private readonly api: Api,
    chapter: Chapter,
  ) {
    super(chapter, TYPING_DELAY);
    this.open(chapter.version, chapter);
  }

  /** Saves the chapter. */
  protected override send(version: number, content: Chapter): Promise<Versioned> {
    return this.api.saveChapter(content.id, version, content);
  }

  /** Changes a part of the chapter. */
  change(part: Partial<Chapter>): void {
    this.commit({ ...this.current(), ...part });
  }
}

/** Lets the reader leave a page once everything is saved, or if they accept to lose the last changes. */
export async function canLeave(saves: readonly Pick<Autosave<unknown>, 'settled'>[], ask: string) {
  const settled = await Promise.all(saves.map((save) => save.settled()));
  return settled.every(Boolean) || window.confirm(ask);
}
