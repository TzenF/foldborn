import { Component, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { Chapter } from '@rules/story';
import { Language } from '../../core/language';

/** Lists the chapters that no branch reaches yet. */
@Component({
  selector: 'app-loose',
  imports: [RouterLink],
  template: `
    <h2>{{ t().tale.loose }}</h2>
    @for (chapter of chapters(); track chapter.id) {
      <a
        class="link"
        data-testid="loose"
        [routerLink]="['/campaigns', campaignId(), 'chapters', chapter.id]"
        >{{ chapter.name }}</a
      >
    }
  `,
  styleUrl: './loose.scss',
})
export class Loose {
  readonly campaignId = input.required<string>();
  readonly chapters = input.required<readonly Chapter[]>();
  protected readonly t = inject(Language).texts;
}
