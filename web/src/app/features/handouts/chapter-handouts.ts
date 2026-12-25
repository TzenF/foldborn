import {
  Component,
  DestroyRef,
  ElementRef,
  computed,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import type { Extras } from '@rules/clues';
import { type Handout, MAX_HANDOUTS, MAX_LETTER, nameOfFile } from '@rules/handouts';
import { MAX_NAME } from '@rules/limits';
import type { Chapter } from '@rules/story';
import { Api, fileUrl } from '../../core/api';
import { type FileProblem, Files } from '../../core/files';
import { Invitations } from '../../core/invitations';
import { Language } from '../../core/language';
import { Paper } from '../../shared/paper';
import { Place } from '../../shared/place';

/** The pictures and the letters of a chapter: one click opens them, a second one shows them to the players. */
@Component({
  selector: 'app-chapter-handouts',
  imports: [Paper, Place],
  templateUrl: './chapter-handouts.html',
  styleUrl: './chapter-handouts.scss',
})
export class ChapterHandouts {
  readonly campaignId = input.required<string>();
  readonly chapter = input.required<Chapter>();
  readonly saved = output<Extras>();
  protected readonly t = inject(Language).texts;
  protected readonly invitations = inject(Invitations);
  protected readonly fileUrl = fileUrl;
  protected readonly limits = { name: MAX_NAME, letter: MAX_LETTER };
  protected readonly isFull = computed(() => this.chapter().handouts.length >= MAX_HANDOUTS);
  /** The one that is open; nothing while a new letter is written. */
  protected readonly opened = signal<Handout | null>(null);
  protected readonly shownId = computed(() => this.invitations.showing().handout?.id);
  protected readonly isShown = computed(
    () => !!this.opened() && this.shownId() === this.opened()!.id,
  );
  protected readonly busy = signal(false);
  protected readonly failed = signal(false);
  protected readonly problem = signal<FileProblem | null>(null);
  private readonly api = inject(Api);
  private readonly files = inject(Files);
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  private readonly form = viewChild.required<ElementRef<HTMLFormElement>>('form');

  /** Knows what the players see for as long as the chapter is open. */
  constructor() {
    this.invitations.follow(inject(DestroyRef));
  }

  /** Opens a picture or a letter, or an empty letter. */
  protected open(handout: Handout | null): void {
    this.opened.set(handout);
    this.failed.set(false);
    this.invitations.showFailed.set(false);
    this.write(handout?.name ?? '', handout?.text ?? '');
    this.dialog().nativeElement.showModal();
  }

  /** Closes the form. */
  protected close(): void {
    this.dialog().nativeElement.close();
  }

  /** Keeps the picture just chosen, named after its file. */
  protected async choose(event: Event): Promise<void> {
    const field = event.target as HTMLInputElement;
    const file = field.files?.[0];
    field.value = ''; // the same file can be chosen again
    if (!file || this.busy()) return;
    const chapterId = this.chapter().id;
    this.busy.set(true);
    const kept = await this.files.addLandscape(this.campaignId(), file);
    this.problem.set(typeof kept === 'string' ? kept : null);
    if (typeof kept !== 'string') {
      const name = nameOfFile(file.name) || this.t().handouts.picture;
      const handout = { name, text: '', imageId: kept.imageId };
      if (!(await this.save(() => this.api.addHandout(chapterId, handout))))
        this.problem.set('failed');
    }
    this.busy.set(false);
  }

  /** Keeps the letter, or what was changed, then closes. */
  protected async submit(event: Event): Promise<void> {
    event.preventDefault();
    if (await this.keep()) this.close();
  }

  /** Keeps what was changed, then shows it to the players. */
  protected async show(): Promise<void> {
    const { id } = this.opened()!;
    if (!this.form().nativeElement.reportValidity() || !(await this.keep())) return;
    await this.invitations.show(this.chapter().handouts.find((one) => one.id === id)!);
    if (!this.invitations.showFailed()) this.close();
  }

  /** Takes it out of the chapter, after asking. */
  protected async remove(): Promise<void> {
    const { id, name } = this.opened()!;
    if (!window.confirm(this.t().handouts.confirmRemove(name))) return;
    if (await this.save(() => this.api.dropHandout(id))) this.close();
  }

  /** Saves the form if something in it changed; tells whether everything is kept. */
  private async keep(): Promise<boolean> {
    const data = new FormData(this.form().nativeElement);
    const name = String(data.get('name')).trim();
    const text = String(data.get('text') ?? '').trim();
    const handout = this.opened();
    if (!handout)
      return this.save(() => this.api.addHandout(this.chapter().id, { name, text, imageId: null }));
    if (name === handout.name && text === handout.text) return true;
    return this.save(() => this.api.writeHandout({ id: handout.id, name, text }));
  }

  /** Asks the server for a change, and tells whether it was kept. */
  private async save(change: () => Promise<Extras>): Promise<boolean> {
    this.busy.set(true);
    this.failed.set(false);
    try {
      this.saved.emit(await change());
      return true;
    } catch {
      this.failed.set(true);
      return false;
    } finally {
      this.busy.set(false);
    }
  }

  /** Fills in the form. */
  private write(name: string, text: string): void {
    const { elements } = this.form().nativeElement;
    (elements.namedItem('name') as HTMLInputElement).value = name;
    (elements.namedItem('text') as HTMLTextAreaElement).value = text;
  }
}
