import { Component, inject } from '@angular/core';
import { addLine, removeLine } from '@rules/sheet';
import { Language } from '../../../core/language';
import { TextField } from '../../../shared/fields';
import { HeroStore } from '../hero-store';

/** The fields the reader invents, because no sheet knows every universe. */
@Component({
  selector: 'app-extras',
  imports: [TextField],
  template: `
    <h2>{{ t().sheet.extras }}</h2>
    <p class="soft">{{ t().sheet.extrasHelp }}</p>
    @for (extra of store.sheet().extras; track $index) {
      <div class="line" data-testid="extra">
        <input
          class="quiet"
          [placeholder]="t().sheet.extraName"
          [attr.aria-label]="t().sheet.extraName"
          [appText]="extra.name"
          (appTextChange)="store.setLine('extras', $index, { name: $event })"
        />
        <input
          class="quiet value"
          [placeholder]="t().sheet.extraValue"
          [attr.aria-label]="extra.name || t().sheet.extraValue"
          [appText]="extra.value"
          (appTextChange)="store.setLine('extras', $index, { value: $event })"
        />
        <button
          type="button"
          class="link"
          data-testid="remove-extra"
          [attr.aria-label]="t().sheet.removeLine(extra.name)"
          (click)="remove($index)"
        >
          ×
        </button>
      </div>
    }
    <button type="button" class="button" data-testid="add-extra" (click)="add()">
      {{ t().sheet.addExtra }}
    </button>
  `,
  styles: `
    @use 'tokens' as *;

    :host {
      display: block;
    }
    h2 {
      margin-bottom: $space-2;
      font-size: $title-md;
    }
    .line {
      display: grid;
      grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) 2rem;
      gap: $space-3;
      margin-top: $space-2;
    }
    .value {
      font-weight: 700;
      text-align: right;
    }
    .link {
      min-height: $control-sm;
      padding: 0;
      font-size: $text-lg;
    }
    .button {
      margin-top: $space-3;
    }
  `,
})
export class Extras {
  protected readonly t = inject(Language).texts;
  protected readonly store = inject(HeroStore);

  /** Adds an empty field. */
  protected add(): void {
    this.store.apply((sheet) => addLine(sheet, 'extras'));
  }

  /** Removes a field. */
  protected remove(at: number): void {
    this.store.apply((sheet) => removeLine(sheet, 'extras', at));
  }
}
