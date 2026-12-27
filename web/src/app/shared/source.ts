import { Component, inject } from '@angular/core';
import { Language } from '../core/language';

/** Says where the free rules come from, in the words their licence asks for. */
@Component({
  selector: 'app-source',
  template: `
    <p lang="en">
      This work includes material from the System Reference Document 5.2.1 (“SRD 5.2.1”) by Wizards
      of the Coast LLC, available at
      <a class="source" href="https://www.dndbeyond.com/srd" target="_blank" rel="noopener"
        >https://www.dndbeyond.com/srd</a
      >. The SRD 5.2.1 is licensed under the Creative Commons Attribution 4.0 International License,
      available at
      <a
        class="source"
        href="https://creativecommons.org/licenses/by/4.0/legalcode"
        target="_blank"
        rel="noopener"
        >https://creativecommons.org/licenses/by/4.0/legalcode</a
      >. Shortened and translated for Foldborn.
    </p>
    @if (t().choices.translated; as note) {
      <p>{{ note }}</p>
    }
  `,
  styles: `
    @use 'tokens' as *;

    p + p {
      margin-top: $space-2;
    }
  `,
})
export class Source {
  protected readonly t = inject(Language).texts;
}
