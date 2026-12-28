import { Component, computed, inject, input } from '@angular/core';
import { changeHero } from '@rules/fight';
import type { Pawn } from '@rules/map-state';
import { DEATH_SAVES } from '@rules/sheet';
import { Language } from '../../core/language';
import { Pips } from '../../shared/pips';
import { FightStore } from './fight-store';

/** The rolls against death of a player at zero, to tick, and on demand what each number of the die means. */
@Component({
  selector: 'app-death-saves',
  imports: [Pips],
  template: `
    @let words = t().fight;
    <h3>{{ words.againstDeath }}</h3>
    <div class="row">
      {{ words.successes }}
      <app-pips
        data-testid="successes"
        [count]="saves"
        [full]="hero().deathSuccesses"
        [label]="words.successes"
        (changed)="tick('deathSuccesses', $event)"
      />
    </div>
    <div class="row">
      {{ words.failures }}
      <app-pips
        data-testid="failures"
        [count]="saves"
        [full]="hero().deathFailures"
        [label]="words.failures"
        (changed)="tick('deathFailures', $event)"
      />
    </div>
    @if (withRules()) {
      <dl data-testid="death-rules">
        @for (rule of words.deathRules(name()); track $index) {
          <div>
            <dt>{{ rule[0] }}</dt>
            <dd>{{ rule[1] }}</dd>
          </div>
        }
      </dl>
      <p>{{ words.deathEnd(name()) }}</p>
    }
  `,
  styles: `
    @use 'tokens' as *;

    h3 {
      font-size: $text-lg;
    }
    .row,
    dl div {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: $space-3;
    }
    dl {
      display: grid;
      gap: $space-2;
      margin: $space-2 0;
      line-height: 1.2;
      div {
        align-items: baseline;
      }
    }
    dt {
      flex: none;
      color: $color-soft;
    }
    dd {
      margin: 0;
      font-weight: 700;
      text-align: right;
    }
    p {
      line-height: 1.3;
    }
  `,
})
export class DeathSaves {
  readonly pawn = input.required<Pawn>();
  /** Reminds of the rules under the boxes. */
  readonly withRules = input(false);
  protected readonly t = inject(Language).texts;
  protected readonly saves = DEATH_SAVES;
  private readonly store = inject(FightStore);
  protected readonly hero = computed(() => this.store.scene().heroes[this.pawn().creatureId]!);
  protected readonly name = computed(() => this.store.nameOf(this.pawn()));

  /** Ticks a roll against death, or unticks it. */
  protected tick(kind: 'deathSuccesses' | 'deathFailures', by: number): void {
    const { creatureId } = this.pawn();
    const count = Math.min(Math.max(this.hero()[kind] + by, 0), DEATH_SAVES);
    this.store.act((scene) => changeHero(scene, creatureId, { [kind]: count }));
  }
}
