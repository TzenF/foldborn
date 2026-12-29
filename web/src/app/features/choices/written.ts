import { Component, computed, inject, input } from '@angular/core';
import { Language } from '../../core/language';
import { ChoiceStore } from './choice-store';

/** Says what was just written on the sheet, and undoes it. */
@Component({
  selector: 'app-written',
  template: `
    @if (sentence(); as sentence) {
      <p data-testid="written">{{ sentence }}</p>
      @if (store.written()?.length) {
        <button type="button" class="link" data-testid="undo" (click)="store.undo()">
          {{ t().choices.undo }}
        </button>
      }
    }
  `,
  styles: `
    @use 'tokens' as *;

    :host {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: $space-4;
      &:has(p) {
        margin-top: $space-3;
      }
    }
    .link {
      flex: none;
    }
    p {
      color: $color-hero;
    }
  `,
  host: { role: 'status' },
})
export class Written {
  /** What matters more than the parts just written, if anything does. */
  readonly instead = input('');
  protected readonly t = inject(Language).texts;
  protected readonly store = inject(ChoiceStore);
  /** Names each part of the sheet once, in plain words. */
  protected readonly sentence = computed(() => {
    const parts = this.store.written();
    if (this.instead()) return this.instead();
    if (!parts) return '';
    const { written, and, done, nothingDone, pointsSettled } = this.t().choices;
    if (parts.length && parts.every((part) => part === 'pointsLeft')) return pointsSettled;
    const words = new Set(parts.flatMap((part) => written[part] ?? []));
    return words.size ? done(and([...words])) : nothingDone;
  });
}
