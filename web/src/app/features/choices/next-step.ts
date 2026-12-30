import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { CreationStep } from '@rules/creation';
import { Language } from '../../core/language';
import { HeroStore } from '../hero/hero-store';
import { ChoiceStore } from './choice-store';

/** The way on, once a step waits for nothing: the next one that does, or the sheet when all is done. */
@Component({
  selector: 'app-next-step',
  imports: [RouterLink],
  template: `
    @if (store.isDone(step())) {
      <a
        class="button button-main"
        data-testid="next-step"
        [routerLink]="next() ? [...hero.path(), 'choices', next()] : hero.path()"
        [queryParams]="{ fresh: null }"
        queryParamsHandling="merge"
      >
        {{ next() ? t().choices.next(next()!) : t().choices.complete }}
      </a>
    }
  `,
  styles: `
    :host {
      display: contents;
    }
  `,
})
export class NextStep {
  /** The step being read. */
  readonly step = input.required<CreationStep>();
  protected readonly t = inject(Language).texts;
  protected readonly store = inject(ChoiceStore);
  protected readonly hero = inject(HeroStore);
  protected readonly next = computed(() => this.store.after(this.step()));
}
