import { Component, computed, inject, input, output, signal } from '@angular/core';
import type { Campaign } from '@rules/campaign';
import { type Clue, type Extras, MAX_CLUE, leftoversOf } from '@rules/clues';
import { Api } from '../../core/api';
import { Language, today } from '../../core/language';
import { Drafts } from '../../core/notes';
import { Place } from '../../shared/place';
import { ClueRow } from './clue-row';

/** The clues of a chapter, with those the players missed before it. One click says that they found one. */
@Component({
  selector: 'app-clue-list',
  imports: [ClueRow, Place],
  template: `
    <form (submit)="add($event)">
      <label class="field">
        {{ t().clues.add }}
        <input
          type="text"
          autocomplete="off"
          data-testid="new-clue"
          [placeholder]="t().clues.addHelp"
          [maxLength]="longest"
          [value]="draft()"
          (input)="drafts.set(key(), $any($event.target).value)"
        />
      </label>
    </form>
    @if (hasFailed()) {
      <p class="error" role="alert">{{ t().clues.failed }}</p>
    }
    @if (isEmpty()) {
      <p class="soft">{{ t().clues.empty }}</p>
    }
    @for (clue of open(); track clue.id) {
      <app-clue-row
        [appPlace]="'clue:' + clue.id"
        [clue]="clue"
        [act]="act"
        [chapterId]="chapterId()"
      />
    }
    @for (from of leftovers(); track from.chapter.id) {
      <h3 data-testid="left">{{ t().clues.left(from.chapter.name) }}</h3>
      @for (clue of from.clues; track clue.id) {
        <app-clue-row
          [appPlace]="'clue:' + clue.id"
          [clue]="clue"
          [act]="act"
          [chapterId]="chapterId()"
        />
      }
    }
    @if (found().length) {
      <h3>{{ t().clues.found }}</h3>
      @for (clue of found(); track clue.id) {
        <app-clue-row
          [appPlace]="'clue:' + clue.id"
          [clue]="clue"
          [act]="act"
          [chapterId]="chapterId()"
        />
      }
    }
  `,
  styles: `
    @use 'tokens' as *;

    :host {
      display: grid;
      gap: $space-3;
    }
    h3 {
      margin-top: $space-2;
      color: $color-soft;
      font: 700 #{$text-md}/#{1.3} $font-body;
      overflow-wrap: anywhere;
    }
  `,
})
export class ClueList {
  readonly campaign = input.required<Campaign>();
  readonly chapterId = input.required<string>();
  /** What hangs on a chapter, after a change: it may be an earlier chapter than this one. */
  readonly saved = output<Extras>();
  protected readonly t = inject(Language).texts;
  protected readonly longest = MAX_CLUE;
  protected readonly drafts = inject(Drafts);
  protected readonly key = computed(() => `clue:${this.chapterId()}`);
  protected readonly draft = computed(() => this.drafts.of(this.key()));
  protected readonly hasFailed = signal(false);
  private readonly mine = computed(
    () => this.campaign().chapters.find(({ id }) => id === this.chapterId())?.clues ?? [],
  );
  protected readonly open = computed(() => this.mine().filter(({ found }) => !found));
  protected readonly leftovers = computed(() =>
    leftoversOf(this.chapterId(), this.campaign().chapters, today()),
  );
  /** Those of this chapter that were found anywhere, then the older ones that were found here. */
  protected readonly found = computed<Clue[]>(() => [
    ...this.mine().filter(({ found }) => found),
    ...this.campaign().chapters.flatMap(({ id, clues }) =>
      id === this.chapterId() ? [] : clues.filter(({ foundIn }) => foundIn === this.chapterId()),
    ),
  ]);
  protected readonly isEmpty = computed(
    () => !this.open().length && !this.leftovers().length && !this.found().length,
  );
  private readonly api = inject(Api);
  /** The change being saved: the next one waits, so that the last answer is always the latest. */
  private last: Promise<unknown> = Promise.resolve();

  /** Writes a new clue; the sentence stays in the field when it could not be kept. */
  protected async add(event: Event): Promise<void> {
    event.preventDefault();
    const [key, id, text] = [this.key(), this.chapterId(), this.draft()];
    if (!text.trim()) return;
    this.drafts.set(key, '');
    (event.target as HTMLFormElement).reset();
    if (!(await this.act((api) => api.addClue(id, text)))) this.drafts.set(key, text);
  }

  /** Asks the server for a change once the last one is over, and tells whether it was kept. */
  protected readonly act = (change: (api: Api) => Promise<Extras>): Promise<boolean> => {
    const done = this.last.then(async () => {
      try {
        this.saved.emit(await change(this.api));
        this.hasFailed.set(false);
        return true;
      } catch {
        this.hasFailed.set(true);
        return false;
      }
    });
    this.last = done;
    return done;
  };
}
