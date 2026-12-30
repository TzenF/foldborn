import { Component, ElementRef, computed, inject, input, viewChild } from '@angular/core';
import { Language } from '../../core/language';
import { cursor } from '../../shared/cursor';
import { FewPips } from '../../shared/pips';
import { type Cast, FightStore } from './fight-store';

/** The slot a spell costs: one button per level, then what was spent. It reminds, and never blocks anything. */
@Component({
  selector: 'app-cast-slot',
  imports: [FewPips],
  template: `
    @if (paid(); as slots) {
      <p #said class="paid" tabindex="-1" data-testid="slot-spent">
        <app-few-pips [count]="slots.max" [full]="slots.left" />
        <span>{{ t().fight.slotSpent(slots.level, slots.left) }}</span>
      </p>
    } @else {
      <p data-testid="slot-title">
        <strong>{{
          isReminder() ? t().fight.spendSlotFor(cast().name) : t().fight.spendSlot
        }}</strong>
      </p>
      @if (hasLeft()) {
        <div class="levels" [class.many]="levels().length > 4">
          @for (slots of levels(); track slots.level) {
            <button
              type="button"
              class="button"
              data-testid="spend-slot"
              [disabled]="!slots.left"
              [attr.aria-label]="t().fight.slotsLeft(slots.level, slots.left, slots.max)"
              (click)="spend(slots.level)"
            >
              {{ t().sheet.spellLevel(slots.level) }}
              <app-few-pips [count]="slots.max" [full]="slots.left" />
            </button>
          }
        </div>
      } @else {
        <p data-testid="no-slot">{{ t().fight.noSlot }}</p>
      }
    }
  `,
  styles: `
    @use 'tokens' as *;

    :host {
      display: grid;
      gap: $space-2;
      line-height: 1.25;
    }
    p {
      margin: 0;
      overflow-wrap: anywhere;
    }
    .levels {
      display: flex;
      flex-wrap: wrap;
      gap: $space-2;
    }
    button {
      flex: 1;
      flex-direction: column;
      gap: $space-1;
      min-width: 6rem;
      padding: $space-2;
      line-height: 1.05;
    }
    // From five levels up, three buttons on a line: what follows stays in sight.
    .many button {
      min-width: 4.25rem;
      padding: $space-2 $space-1;
      font-size: $text-sm;
    }
    .paid {
      display: flex;
      align-items: center;
      gap: $space-3;
      color: $color-hero;
      font-weight: 700;
      span {
        flex: 1;
      }
    }
  `,
})
export class CastSlot {
  readonly cast = input.required<Cast>();
  /** The area is already on the map: the spell must be named again. */
  readonly isReminder = input(false);
  protected readonly t = inject(Language).texts;
  private readonly store = inject(FightStore);
  private readonly said = viewChild<ElementRef<HTMLElement>>('said');
  private readonly cursorTo = cursor();
  /** The slots that can pay for the spell: those of its level, and those above. */
  protected readonly levels = computed(() =>
    this.store
      .slots()
      .map(({ max, used }, at) => ({ level: at + 1, max, left: max - used }))
      .filter(({ level, max }) => max && level >= this.cast().level),
  );
  protected readonly hasLeft = computed(() => this.levels().some(({ left }) => left));
  protected readonly paid = computed(() => {
    const level = this.store.paidFor(this.cast());
    return this.levels().find((slots) => slots.level === level);
  });

  /** Spends a slot of a level: the sentence that takes the place of the buttons keeps the cursor. */
  protected spend(level: number): void {
    this.store.spend(level);
    this.cursorTo(() => this.said());
  }
}
