import { Component, ElementRef, computed, inject, input, signal, viewChild } from '@angular/core';
import { MAX_EFFECT, conditionOf, plainState } from '@rules/conditions';
import { Api } from '../../core/api';
import { Language } from '../../core/language';
import { cursor } from '../../shared/cursor';
import { FightStore } from './fight-store';

/** What a state changes: the rules of the game say it, or the game master wrote it for one they invented. */
@Component({
  selector: 'app-state-effect',
  template: `
    @if (effects(); as effects) {
      @for (effect of effects; track $index) {
        <p>
          <strong>{{ effect[0] }}</strong> {{ effect[1] }}
        </p>
      }
    } @else if (own() && !isWriting()) {
      <p>{{ own() }}</p>
      <button #opener type="button" class="link" data-testid="rewrite" (click)="rewrite()">
        {{ t().states.rewrite }}
      </button>
    } @else {
      <form (submit)="keep($event, field.value)">
        <label class="field">
          {{ t().states.own }}
          <textarea
            #field
            rows="3"
            data-testid="own-effect"
            aria-describedby="own-help"
            [maxLength]="longest"
            [value]="own()"
            (keydown.enter)="keep($event, field.value)"
          ></textarea>
        </label>
        <p id="own-help" class="soft">{{ t().states.ownHelp }}</p>
        @if (hasFailed()) {
          <p class="error" role="alert">{{ t().states.failed }}</p>
        }
        <button type="submit" class="button" data-testid="keep-effect">
          {{ t().states.keep }}
        </button>
      </form>
    }
  `,
  styles: `
    @use 'tokens' as *;

    :host {
      display: grid;
      gap: $space-2;
      padding: $space-3 $space-4;
      border-left: 4px solid $color-hero;
      background: $color-black;
      line-height: 1.25;
    }
    p {
      white-space: pre-line;
      overflow-wrap: anywhere;
    }
    form {
      display: grid;
      gap: $space-2;
    }
  `,
  host: {
    'data-testid': 'effect',
    role: 'region',
    '[attr.aria-label]': 't().states.what(state())',
  },
})
export class StateEffect {
  readonly state = input.required<string>();
  /** The name of the pawn. */
  readonly who = input.required<string>();
  protected readonly t = inject(Language).texts;
  protected readonly longest = MAX_EFFECT;
  protected readonly isWriting = signal(false);
  protected readonly hasFailed = signal(false);
  private readonly store = inject(FightStore);
  private readonly api = inject(Api);
  /** What the rules say; nothing for an invented state. */
  protected readonly effects = computed(() => {
    const key = conditionOf(this.state());
    return key && this.t().states.effects[key](this.who());
  });
  /** What the game master wrote about it. */
  protected readonly own = computed(
    () => this.store.campaign.value()?.stateTexts[plainState(this.state())] ?? '',
  );

  private readonly opener = viewChild<ElementRef<HTMLElement>>('opener');
  private readonly field = viewChild<ElementRef<HTMLElement>>('field');
  private readonly cursorTo = cursor();

  /** Opens the text again, to correct it. */
  protected rewrite(): void {
    this.isWriting.set(true);
    this.cursorTo(this.field);
  }

  /** Keeps what the game master wrote, for the whole campaign; an empty text forgets it. */
  protected async keep(event: Event, text: string): Promise<void> {
    event.preventDefault();
    this.hasFailed.set(false);
    try {
      const { id } = this.store.campaign.value()!;
      this.store.update(await this.api.writeStateText(id, this.state(), text.trim()));
      this.isWriting.set(false);
      this.cursorTo(() => this.opener() ?? this.field());
    } catch {
      this.hasFailed.set(true);
    }
  }
}
