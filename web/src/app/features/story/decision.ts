import {
  Component,
  ElementRef,
  afterRenderEffect,
  computed,
  inject,
  input,
  model,
  output,
  viewChild,
  viewChildren,
} from '@angular/core';
import { type Chapter, MAX_CHOICES, decides, followersOf } from '@rules/story';
import { Language } from '../../core/language';
import { cursor } from '../../shared/cursor';
import { TextField } from '../../shared/fields';
import { type Draft, addChoice, change, isWritten, lead, withDraft } from './draft';

/** The value of « a new chapter » in the list of destinations. */
const NEW = 'new';

/** Writes what the players have to decide after a chapter, beside the tree that grows at the same time. */
@Component({
  selector: 'app-decision',
  imports: [TextField],
  templateUrl: './decision.html',
  styleUrl: './decision.scss',
  host: { '(keydown.escape)': 'cancelled.emit()' },
})
export class DecisionPanel {
  readonly draft = model.required<Draft>();
  /** The chapters in the database. */
  readonly chapters = input.required<readonly Chapter[]>();
  readonly failed = input<'failed' | 'outdated' | null>(null);
  readonly busy = input(false);
  readonly saved = output();
  readonly cancelled = output();
  readonly removed = output();
  /** Asks for a chapter that simply follows, without any decision. */
  readonly followed = output();
  /** Says that the story can end here. */
  readonly ended = output();
  protected readonly t = inject(Language).texts;
  protected readonly isWritten = isWritten;
  protected readonly NEW = NEW;
  protected readonly MAX_CHOICES = MAX_CHOICES;
  protected readonly chapter = computed(() =>
    this.chapters().find(({ id }) => id === this.draft().from),
  );
  protected readonly exists = computed(() => decides(this.chapter()!));
  /** The chapters a choice may lead to, those being created included. */
  protected readonly followers = computed(() =>
    followersOf(this.draft().from, withDraft(this.chapters(), this.draft())),
  );

  /** True when a choice could lead to a chapter that already exists. */
  protected readonly canJoin = computed(
    () => followersOf(this.draft().from, this.chapters()).length > 0,
  );

  private readonly answers = viewChildren<ElementRef<HTMLElement>>('answer');
  private readonly adder = viewChild<ElementRef<HTMLElement>>('adder');
  private readonly cursorTo = cursor();

  /** Starts at the question, each time another decision is opened. */
  constructor() {
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    const from = computed(() => this.draft().from);
    afterRenderEffect(() => {
      from();
      const fields = [...host.querySelectorAll<HTMLInputElement>('input')];
      (fields.find(({ value }) => !value) ?? fields[0])?.focus();
    });
  }

  /** Finds the chapter being created for a choice, if there is one. */
  protected freshOf(id: string | null) {
    return this.draft().fresh.find((fresh) => fresh.id === id);
  }

  /** Changes the question. */
  protected ask(question: string): void {
    this.draft.update((draft) => ({ ...draft, question, changed: true }));
  }

  /** Changes the words of a choice. */
  protected say(at: number, text: string): void {
    this.draft.update((draft) => change(draft, at, { text }));
  }

  /** Names a chapter being created. */
  protected name(id: string, name: string): void {
    this.draft.update((draft) => ({
      ...draft,
      changed: true,
      fresh: draft.fresh.map((fresh) => (fresh.id === id ? { ...fresh, name } : fresh)),
    }));
  }

  /** Leads a choice to a chapter that exists, to a new one, or nowhere for now. */
  protected lead(at: number, to: string): void {
    this.draft.update((draft) =>
      to === NEW ? lead(draft, at, this.named) : change(draft, at, { to: to || null }),
    );
  }

  /** Adds a choice. */
  protected add(): void {
    this.draft.update((draft) => ({ ...addChoice(draft, this.named), changed: true }));
    this.cursorTo(() => this.answers().at(-1));
  }

  /** Removes a choice; the chapter it led to stays in the story. */
  protected remove(at: number): void {
    this.draft.update((draft) => ({
      ...draft,
      changed: true,
      choices: draft.choices.filter((_, now) => now !== at),
    }));
    this.cursorTo(this.adder);
  }

  /** Gives a name to a chapter being created, after those that exist. */
  private readonly named = (rank: number) => this.t().tale.chapter(this.chapters().length + rank);
}
