import { Component, computed, inject, input } from '@angular/core';
import type { Sheet } from '@rules/sheet';
import { Language } from '../core/language';

/** How a player is doing: a bar, and the same thing in words. Nothing while the hit points are not known. */
@Component({
  selector: 'app-health',
  template: `
    @if (sheet().maxHp; as max) {
      <span class="bar" aria-hidden="true"><span [style.width.%]="part()"></span></span>
      {{ t().hpOf(sheet().hp ?? max, max) }}
    }
  `,
  styles: `
    @use 'tokens' as *;

    :host {
      display: block;
    }
    .bar,
    .bar span {
      display: block;
      height: 9px;
      background: $color-black;
    }
    .bar {
      margin: $space-2 0 $space-1;
    }
    .bar span {
      background: $color-hero;
    }
  `,
})
export class Health {
  readonly sheet = input.required<Sheet>();
  protected readonly t = inject(Language).texts;
  protected readonly part = computed(() => {
    const { hp, maxHp } = this.sheet();
    if (!maxHp) return 0;
    return Math.min(100, Math.max(0, ((hp ?? maxHp) / maxHp) * 100));
  });
}
