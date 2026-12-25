import { HttpErrorResponse } from '@angular/common/http';
import {
  Component,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import type { Campaign } from '@rules/campaign';
import { type Chapter, EMPTY_CHAPTER, justAdded, decides, leadTo, treeOf } from '@rules/story';
import { Api } from '../../core/api';
import { Language } from '../../core/language';
import { Loaded } from '../../core/loaded';
import { Problem } from '../../shared/problem';
import { pictureOf } from '../../shared/worlds';
import { CampaignSearch } from '../search/campaign-search';
import { DecisionPanel } from './decision';
import { type Draft, chaptersToAdd, contentOf, isWritten, openDraft, withDraft } from './draft';
import { ImportDialog } from './import';
import { Legend } from './legend';
import { Loose } from './loose';
import { StoryTree } from './tree';

/** The whole story of a campaign, as a decision tree. */
@Component({
  selector: 'app-story',
  imports: [
    RouterLink,
    CampaignSearch,
    DecisionPanel,
    ImportDialog,
    Legend,
    Loose,
    Problem,
    StoryTree,
  ],
  templateUrl: './story.html',
  styleUrl: './story.scss',
  host: {
    '[class.writing]': 'draft()',
    '[attr.data-world]': 'campaign.value()?.world',
    '(window:beforeunload)': 'warn($event)',
  },
})
export class StoryPage {
  readonly id = input.required<string>();
  protected readonly t = inject(Language).texts;
  protected readonly pictureOf = pictureOf;
  protected readonly campaign = new Loaded<Campaign>();
  protected readonly chapters = computed(() => this.campaign.value()?.chapters ?? []);
  /** The decision being written, if there is one. */
  protected readonly draft = signal<Draft | null>(null);
  /** The campaign with the decision being written: the tree grows before anything is saved. */
  protected readonly shown = computed(() => {
    const campaign = this.campaign.value()!;
    const draft = this.draft();
    return draft ? { ...campaign, chapters: withDraft(campaign.chapters, draft) } : campaign;
  });
  protected readonly fresh = computed(() => new Set(this.draft()?.fresh.map(({ id }) => id) ?? []));
  protected readonly hasDecisions = computed(() => this.shown().chapters.some(decides));
  /** The chapters that no branch reaches yet. */
  protected readonly loose = computed(() =>
    treeOf(this.shown().chapters)
      .flat()
      .flatMap((node) => (node.kind === 'chapter' && node.loose ? [node.chapter] : [])),
  );
  /** True when the reader wants the story at full size, even if it overflows. */
  protected readonly large = signal(false);
  protected readonly failed = signal<'failed' | 'outdated' | null>(null);
  protected readonly busy = signal(false);
  protected readonly tree = viewChild(StoryTree);
  protected readonly search = viewChild(CampaignSearch);
  private readonly api = inject(Api);
  private readonly router = inject(Router);

  /** Reads the campaign each time the address names another one. */
  constructor() {
    effect(() => {
      this.id();
      untracked(() => {
        this.draft.set(null);
        void this.load();
      });
    });
  }

  /** Reads the campaign and its chapters. */
  protected async load(): Promise<void> {
    await this.campaign.load(() => this.api.campaign(this.id()));
  }

  /** Saves the decision being written before the page goes away. */
  async canLeave(): Promise<boolean> {
    return (await this.save()) || window.confirm(this.t().leaveUnsaved);
  }

  /** Makes the browser ask before closing a window with a decision that is not saved. */
  protected warn(event: BeforeUnloadEvent): void {
    if (this.draft()?.changed) event.preventDefault();
  }

  /** Opens the decision of a chapter, once the one being written is saved. */
  protected async decide({ from, more }: { from: Chapter; more: boolean }): Promise<void> {
    if (this.busy() || !(await this.save())) return;
    const chapter = this.chapters().find(({ id }) => id === from.id);
    if (!chapter) return;
    /** Names the chapters to come after those that exist. */
    const named = (rank: number) => this.t().tale.chapter(this.chapters().length + rank);
    this.draft.set(openDraft(chapter, more, named));
  }

  /** Saves the decision being written, or the one the page suggested if it is accepted; tells whether nothing is left to save. */
  protected async save(accepted = false): Promise<boolean> {
    const draft = this.draft();
    if (!draft || !(draft.changed || accepted)) {
      this.close();
      return true;
    }
    return this.run(async () => {
      const known = new Set(this.chapters().map(({ id }) => id));
      const added = chaptersToAdd(draft).filter(({ id }) => !known.has(id));
      if (added.length) {
        await this.api.addChapters(this.id(), added);
        this.keep([...this.chapters(), ...added.map(justAdded)]);
      }
      await this.change(draft.from, contentOf(draft));
    });
  }

  /** Removes the decision; the chapters it led to stay in the story. */
  protected async remove(): Promise<void> {
    if (!window.confirm(this.t().tale.confirmDecision)) return;
    await this.run(() => this.change(this.draft()!.from, { question: '', choices: [] }));
  }

  /** Says that the story can end after this chapter. */
  protected async end(): Promise<void> {
    await this.run(() => this.change(this.draft()!.from, { ending: true }));
  }

  /** Closes the panel, and goes back to the tree. */
  protected close(): void {
    const from = this.draft()?.from;
    this.draft.set(null);
    this.failed.set(null);
    if (from) setTimeout(() => this.tree()?.focus(from));
  }

  /** Gives up the decision being written, after asking if something would be lost. */
  protected cancel(): void {
    const draft = this.draft();
    if (draft && isWritten(draft) && !window.confirm(this.t().tale.confirmCancel)) return;
    this.close();
  }

  /** Writes the chapter that simply follows another one. */
  protected follow(): void {
    const from = this.chapters().find(({ id }) => id === this.draft()?.from);
    this.draft.set(null);
    if (from) void this.add({ from, choice: null });
  }

  /** Adds an empty chapter, after another one if asked, and opens it. */
  protected async add(after?: { from: Chapter; choice: number | null }): Promise<void> {
    if (this.busy() || !(await this.save())) return;
    const id = crypto.randomUUID();
    const name = this.t().tale.chapter(this.chapters().length + 1);
    const done = await this.run(async () => {
      await this.api.addChapters(this.id(), [{ ...EMPTY_CHAPTER, id, name }]);
      this.keep([...this.chapters(), justAdded({ ...EMPTY_CHAPTER, id, name })]);
      const from = this.chapters().find((chapter) => chapter.id === after?.from.id);
      if (after && from) await this.change(from.id, leadTo(from, after.choice, id));
    });
    if (!done) return;
    await this.router.navigate(['/campaigns', this.id(), 'chapters', id], {
      queryParams: { new: true },
    });
  }

  /** Does one thing at a time with the database, then closes the panel; tells whether it worked. */
  private async run(work: () => Promise<void>): Promise<boolean> {
    if (this.busy()) return false;
    this.busy.set(true);
    this.failed.set(null);
    try {
      await work();
      this.close();
      return true;
    } catch (error) {
      // Another window changed the chapter: the reader decides which version to keep.
      const outdated = error instanceof HttpErrorResponse && error.status === 409;
      if (outdated) await this.load();
      this.failed.set(outdated ? 'outdated' : 'failed');
      return false;
    } finally {
      this.busy.set(false);
    }
  }

  /** Saves a part of a chapter, and remembers its new version. */
  private async change(id: string, part: Partial<Chapter>): Promise<void> {
    const chapter = this.chapters().find((other) => other.id === id)!;
    const next = { ...chapter, ...part };
    const { version } = await this.api.saveChapter(id, chapter.version, next);
    this.keep(this.chapters().map((other) => (other.id === id ? { ...next, version } : other)));
  }

  /** Puts the chapters just saved in the campaign on the page. */
  private keep(chapters: readonly Chapter[]): void {
    this.campaign.value.update((campaign) => campaign && { ...campaign, chapters });
  }
}
