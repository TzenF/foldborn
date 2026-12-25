import { Component, booleanAttribute, inject, input, output, signal } from '@angular/core';
import { type FileProblem, Files } from '../core/files';
import { Language } from '../core/language';

/** The button that attaches the PDF sheet sent by a player. */
@Component({
  selector: 'app-pdf-button',
  template: `
    <label class="button" [class.busy]="busy()">
      {{ replace() ? t().replaceFile : t().attachPdf }}
      <input
        type="file"
        class="visually-hidden"
        accept="application/pdf,.pdf"
        data-testid="pdf"
        [disabled]="busy()"
        (change)="attach($event)"
      />
    </label>
    @if (problem(); as problem) {
      <p class="error" role="alert">{{ t().fileProblems[problem] }}</p>
    }
  `,
  styles: `
    label {
      position: relative;
    }
    .busy {
      opacity: 0.45;
    }
  `,
})
export class PdfButton {
  readonly campaignId = input.required<string>();
  readonly replace = input(false, { transform: booleanAttribute });
  readonly attached = output<{ pdfId: string; pdfName: string }>();
  protected readonly t = inject(Language).texts;
  protected readonly problem = signal<FileProblem | null>(null);
  protected readonly busy = signal(false);
  private readonly files = inject(Files);

  /** Sends the file chosen, or says why it is refused. */
  protected async attach(event: Event): Promise<void> {
    const field = event.target as HTMLInputElement;
    const file = field.files?.[0];
    if (!file) return;
    this.busy.set(true);
    const kept = await this.files.addPdf(this.campaignId(), file);
    this.busy.set(false);
    field.value = ''; // the same file can be chosen again
    this.problem.set(typeof kept === 'string' ? kept : null);
    if (typeof kept !== 'string') this.attached.emit(kept);
  }
}
