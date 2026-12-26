import { Component, inject } from '@angular/core';
import { Language } from '../core/language';

/** The button that changes the language of the interface. */
@Component({
  selector: 'app-language-switch',
  template: `<button
    type="button"
    class="button"
    data-testid="language"
    (click)="language.toggle()"
  >
    {{ language.texts().otherLanguage }}
  </button>`,
})
export class LanguageSwitch {
  protected readonly language = inject(Language);
}
