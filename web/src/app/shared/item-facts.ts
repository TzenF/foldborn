import { Component, booleanAttribute, computed, inject, input } from '@angular/core';
import { type Truth, isUnknown } from '@rules/truth';
import { glued } from '../core/french';
import { Language } from '../core/language';

/** What an object does, under its name; in red, what only the game master may know: its real name, what it hides. */
@Component({
  selector: 'app-item-facts',
  template: `
    @if (secret(); as text) {
      <p class="secret" data-testid="secret-truth">{{ t().loot.forYou(text) }}</p>
    } @else if (does(); as text) {
      <p class="soft" data-testid="item-does">{{ text }}</p>
    }
    @if (line().hides && !isEdited()) {
      <p class="secret" data-testid="hidden">
        {{ secret() ? line().hides : t().loot.forYou(line().hides) }}
      </p>
    }
  `,
  styles: `
    @use 'tokens' as *;

    :host {
      display: block;
      font-size: $text-sm;
      line-height: 1.3;
      overflow-wrap: anywhere;
      &:empty {
        display: none;
      }
    }
    p {
      white-space: pre-line;
    }
    .secret {
      color: $color-error;
    }
  `,
})
export class ItemFacts {
  readonly line = input.required<{ readonly hides: string; readonly truth?: Truth | null }>();
  /** What it hides is already in a field beside. */
  readonly isEdited = input(false, { transform: booleanAttribute });
  protected readonly t = inject(Language).texts;
  protected readonly secret = computed(() => {
    const { truth } = this.line();
    if (!truth || !isUnknown({ truth })) return '';
    return this.t().item.secret(truth.name, glued(truth.about), truth.attunement);
  });
  protected readonly does = computed(() => glued(this.line().truth?.about ?? ''));
}
