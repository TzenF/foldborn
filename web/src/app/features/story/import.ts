import { Component, ElementRef, inject, input, output, signal, viewChild } from '@angular/core';
import { MAX_IMPORT, type NewChapter, chaptersFrom, pagesOf } from '@rules/story';
import { Api } from '../../core/api';
import { type DocumentProblem, type Read, readDocument } from '../../core/documents';
import { Language } from '../../core/language';

/** The form that turns a Word document or a text file into chapters, after showing them. */
@Component({
  selector: 'app-import-dialog',
  templateUrl: './import.html',
  styleUrl: './import.scss',
})
export class ImportDialog {
  readonly campaignId = input.required<string>();
  readonly added = output();
  protected readonly t = inject(Language).texts;
  protected readonly pagesOf = pagesOf;
  protected readonly found = signal<{ chapters: NewChapter[]; lost: Read['lost'] } | null>(null);
  protected readonly problem = signal<DocumentProblem | null>(null);
  protected readonly failed = signal(false);
  protected readonly busy = signal(false);
  private readonly api = inject(Api);
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  /** Opens the form, without any file. */
  open(): void {
    this.found.set(null);
    this.problem.set(null);
    this.failed.set(false);
    this.dialog().nativeElement.showModal();
  }

  /** Closes the form without adding anything. */
  protected close(): void {
    this.dialog().nativeElement.close();
  }

  /** Reads the file chosen and shows its chapters, or says why it cannot. */
  protected async choose(event: Event): Promise<void> {
    const field = event.target as HTMLInputElement;
    const file = field.files?.[0];
    if (!file) return;
    this.busy.set(true);
    const read = await readDocument(file);
    this.busy.set(false);
    field.value = ''; // the same file can be chosen again
    this.found.set(null);
    this.problem.set(null);
    if (typeof read === 'string') {
      this.problem.set(read);
      return;
    }
    const name = file.name.replace(/\.[^.]+$/, '');
    const chapters = chaptersFrom(read.lines, name, () => crypto.randomUUID());
    if (chapters.length > MAX_IMPORT) this.problem.set('tooMany');
    else this.found.set({ chapters, lost: read.lost });
  }

  /** Adds the chapters shown to the story. */
  protected async keep(): Promise<void> {
    const found = this.found();
    if (!found || this.busy()) return;
    this.busy.set(true);
    this.failed.set(false);
    try {
      await this.api.addChapters(this.campaignId(), found.chapters);
      this.close();
      this.added.emit();
    } catch {
      this.failed.set(true);
    } finally {
      this.busy.set(false);
    }
  }
}
