import { Component, inject, input, output } from '@angular/core';
import type { Mark } from '@rules/map-state';
import { Language } from '../core/language';
import { TextField } from './fields';

/** What the game master wrote on a cell: a trap or a note, and its text. */
@Component({
  selector: 'app-mark-form',
  imports: [TextField],
  template: `
    @let m = mark();
    <div class="pair" role="group" [attr.aria-label]="t().fight.addMark">
      @for (kind of kinds; track kind) {
        <button
          type="button"
          class="button"
          [attr.data-testid]="'mark-' + kind"
          [attr.aria-pressed]="m.kind === kind"
          (click)="changed.emit({ ...m, kind })"
        >
          {{ t().fight.marks[kind] }}
        </button>
      }
    </div>
    <label class="field">
      {{ t().fight.markText }}
      <textarea
        rows="2"
        data-testid="mark-text"
        [appText]="m.text"
        (appTextChange)="changed.emit({ ...m, text: $event })"
      ></textarea>
    </label>
    <p class="soft">{{ t().fight.markHelp }}</p>
    @if (m.kind === 'trap') {
      <label class="check">
        <input
          type="checkbox"
          data-testid="mark-shown"
          [checked]="m.shown"
          (change)="changed.emit({ ...m, shown: !m.shown })"
        />
        {{ t().fight.showTrap }}
      </label>
      @if (m.shown) {
        <p class="soft">{{ t().fight.trapShown }}</p>
      }
    }
    <div class="pair">
      <button type="button" class="button" data-testid="mark-remove" (click)="removed.emit()">
        {{ t().fight.removeMark }}
      </button>
      <button type="button" class="button" data-testid="mark-close" (click)="closed.emit()">
        {{ t().fight.close }}
      </button>
    </div>
  `,
  styles: `
    @use 'tokens' as *;

    :host {
      display: grid;
      gap: $space-3;
    }
    .pair {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: $space-2;
    }
    [aria-pressed='true'] {
      border-color: $color-hero;
      background: $color-hero;
      color: $color-ink;
    }
    p {
      line-height: 1.25;
    }
  `,
})
export class MarkForm {
  readonly mark = input.required<Mark>();
  readonly changed = output<Mark>();
  readonly removed = output();
  readonly closed = output();
  protected readonly t = inject(Language).texts;
  protected readonly kinds = ['trap', 'note'] as const;
}
