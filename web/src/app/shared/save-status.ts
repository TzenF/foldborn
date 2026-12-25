import { Component, computed, inject, input, output } from '@angular/core';
import type { Autosave, SaveStatus } from '../core/autosave';
import { Language } from '../core/language';

/** From the least to the most worrying. */
const ORDER: readonly SaveStatus[] = ['saved', 'saving', 'nameless', 'failed', 'outdated'];

/** Says whether what is on the page is in the database, and stops the browser from closing too early. */
@Component({
  selector: 'app-save-status',
  template: `
    @switch (status()) {
      @case ('saved') {
        @if (savedAt(); as date) {
          {{ t().savedAt(language.time(date)) }}
        }
      }
      @case ('saving') {
        {{ t().saving }}
      }
      @case ('nameless') {
        {{ t().nameless }}
      }
      @case ('failed') {
        {{ t().notSaved }}
      }
      @case ('outdated') {
        {{ t().outdated }}
        <button type="button" class="button" data-testid="reload" (click)="reload.emit()">
          {{ t().reload }}
        </button>
      }
    }
  `,
  host: {
    role: 'status',
    'data-testid': 'status',
    '[class.error]': "status() === 'failed' || status() === 'outdated'",
    '(window:beforeunload)': 'warn($event)',
  },
  styles: `
    :host {
      display: flex;
      align-items: center;
      gap: 0.75rem;
    }
  `,
})
export class SaveStatusLine {
  readonly saves = input.required<readonly Autosave<unknown>[]>();
  readonly reload = output();
  protected readonly language = inject(Language);
  protected readonly t = this.language.texts;
  protected readonly status = computed(() =>
    this.saves()
      .map((save) => save.status())
      .reduce<SaveStatus>(
        (worst, status) => (ORDER.indexOf(status) > ORDER.indexOf(worst) ? status : worst),
        'saved',
      ),
  );
  protected readonly savedAt = computed(() =>
    this.saves().reduce<Date | null>((latest, save) => {
      const date = save.savedAt();
      return date && (!latest || date > latest) ? date : latest;
    }, null),
  );

  /** Makes the browser ask before closing a window whose last changes are not saved. */
  protected warn(event: BeforeUnloadEvent): void {
    if (this.status() !== 'saved') event.preventDefault();
  }
}
