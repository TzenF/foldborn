import { Component, inject } from '@angular/core';
import { Language } from '../core/language';

/** The button that changes the language of the interface. */
@Component({
  selector: 'app-language-switch',
  template: `<button type="button" data-testid="language" (click)="language.toggle()">
    {{ language.texts().otherLanguage }}
  </button>`,
  styles: `
    button {
      min-height: 2.75rem;
      border: 0;
      background: none;
      text-decoration: underline;
      cursor: pointer;
    }
  `,
})
export class LanguageSwitch {
  protected readonly language = inject(Language);
}
