import { Component, computed, inject, input } from '@angular/core';
import { spellBonus, spellRoll } from '@rules/conditions';
import { rollForSpell } from '@rules/fight';
import type { Pawn } from '@rules/map-state';
import { signed } from '@rules/sheet';
import { Language } from '../../core/language';
import { FightStore } from './fight-store';

/** Reminds the game master of the roll that a hurt caster owes to keep their spell, and takes the answer. */
@Component({
  selector: 'app-spell-roll',
  template: `
    @let name = store.nameOf(pawn());
    <h2>{{ t().states.keeps(name) }}</h2>
    <p>
      {{ t().states.onSpell(name) }} <strong>{{ pawn().spell }}</strong>
      {{ t().states.blow(blow()) }}
    </p>
    <p>{{ t().states.mustReach }}</p>
    <p class="reach">
      <strong data-testid="reach">{{ reach() }}</strong>
      <span class="soft">{{ bonus() }}</span>
    </p>
    <button type="button" class="button button-main" data-testid="passed" (click)="answer(true)">
      {{ t().states.passed }}
    </button>
    <button type="button" class="button" data-testid="missed" (click)="answer(false)">
      {{ t().states.missed }}
    </button>
    @if (others()) {
      <p class="soft" data-testid="more-rolls">{{ t().states.more(others()) }}</p>
    }
  `,
  styles: `
    @use 'tokens' as *;

    h2 {
      font-size: $title-sm;
      overflow-wrap: anywhere;
    }
    .reach {
      display: flex;
      align-items: baseline;
      gap: $space-3;
      strong {
        font: 400 3.375rem/1 $font-title;
      }
    }
  `,
  host: { role: 'alert', 'data-testid': 'spell-roll' },
})
export class SpellRoll {
  readonly pawn = input.required<Pawn>();
  protected readonly t = inject(Language).texts;
  protected readonly store = inject(FightStore);
  protected readonly blow = computed(() => this.pawn().blows[0] ?? 0);
  protected readonly reach = computed(() => spellRoll(this.blow()));
  protected readonly bonus = computed(() => {
    const creature = this.store.creatureOf(this.pawn());
    const bonus = creature ? spellBonus(creature.sheet) : null;
    const { withBonus, noBonus } = this.t().states;
    return bonus === null ? noBonus : withBonus(signed(bonus));
  });
  /** How many rolls wait behind this one. */
  protected readonly others = computed(
    () => this.store.owed().reduce((sum, { blows }) => sum + blows.length, 0) - 1,
  );

  /** Keeps the spell going, or ends it. */
  protected answer(isKept: boolean): void {
    this.store.act((scene) => rollForSpell(scene, this.pawn().id, isKept), true);
  }
}
