import { Component, inject } from '@angular/core';
import { Language } from '../../core/language';

/** Says what the shapes and the colours of the tree mean. */
@Component({
  selector: 'app-legend',
  template: `
    <span>
      <svg viewBox="0 0 46 26" aria-hidden="true"><path class="taken" d="M0 13H46" /></svg>
      {{ t().tale.legend.taken }}
    </span>
    <span>
      <svg viewBox="0 0 46 26" aria-hidden="true"><path d="M10 2H36L44 13L36 24H10L2 13Z" /></svg>
      {{ t().tale.legend.decision }}
    </span>
    <span>
      <svg viewBox="0 0 46 26" aria-hidden="true"><rect y="3" width="46" height="20" /></svg>
      {{ t().tale.legend.chapter }}
    </span>
  `,
  styleUrl: './legend.scss',
})
export class Legend {
  protected readonly t = inject(Language).texts;
}
