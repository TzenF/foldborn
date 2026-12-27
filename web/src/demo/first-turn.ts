import { Component, computed, inject } from '@angular/core';
import { FIRST_TURN } from '@demo/addresses';
import { isOut } from '@rules/map-state';
import { Language } from '../app/core/language';
import { FightStore } from '../app/features/fight/fight-store';
import { DEMO_TEXTS } from './demo-texts';
import { DemoStore } from './demo-store';

/** Guides a visitor through one turn: three steps that tick themselves off as the fight goes. */
@Component({
  selector: 'app-first-turn',
  template: `
    @if (!isBusy()) {
      <section aria-labelledby="tips-title" data-testid="tips">
        <h3 id="tips-title">{{ isPlayed() ? t().played : t().tips }}</h3>
        @if (isPlayed()) {
          <p>{{ t().playedHelp }}</p>
        } @else {
          <ol>
            @for (step of steps(); track step.name) {
              <li
                [class.now]="$index === now()"
                [attr.aria-current]="$index === now() ? 'step' : null"
                data-testid="tip"
              >
                @if (step.isDone) {
                  <svg viewBox="0 0 22 22" role="img" [attr.aria-label]="t().done">
                    <path d="M3 12l5 5L19 5" />
                  </svg>
                } @else {
                  <span class="rank" aria-hidden="true">{{ $index + 1 }}</span>
                }
                <p>
                  <strong>{{ step.name }}</strong>
                  @if ($index === now()) {
                    <span>{{ step.help }}</span>
                  }
                </p>
              </li>
            }
          </ol>
        }
        <button type="button" class="link" data-testid="hide-tips" (click)="demo.hideTips()">
          {{ t().hideTips }}
        </button>
      </section>
    } @else if (!isPlayed() && !store.panel() && steps()[now()]; as step) {
      <section class="brief" data-testid="tip-now">
        <strong>{{ step.name }}</strong>
        <p>{{ step.help }}</p>
      </section>
    }
  `,
  styleUrl: './first-turn.scss',
})
export class FirstTurn {
  protected readonly demo = inject(DemoStore);
  private readonly language = inject(Language);
  protected readonly t = computed(() => DEMO_TEXTS[this.language.code()]);
  protected readonly store = inject(FightStore);
  /** Something is chosen: only the step to do now is kept in sight. */
  protected readonly isBusy = computed(
    () => !!this.store.panel() || this.store.chosen().length > 0,
  );
  /** The turn is over: someone else plays, or it is already another round. */
  protected readonly isPlayed = computed(() => {
    const { fight } = this.store.scene();
    const active = this.store.active()?.creatureId;
    return !!fight && (fight.round !== FIRST_TURN.round || active !== FIRST_TURN.heroId);
  });
  protected readonly steps = computed(() => {
    const t = this.t();
    const { pawns } = this.store.scene();
    const hero = pawns.find(({ creatureId }) => creatureId === FIRST_TURN.heroId);
    const foe = pawns.find(({ creatureId }) => creatureId === FIRST_TURN.foeId);
    const { x, y } = FIRST_TURN.from;
    return [
      { name: t.move, help: t.moveHelp, isDone: hero?.x !== x || hero.y !== y },
      {
        name: t.attack,
        help: this.store.chosen()[0]?.creatureId === FIRST_TURN.foeId ? t.attackNow : t.attackHelp,
        isDone: !foe || isOut(foe) || (foe.hp ?? Infinity) < FIRST_TURN.foeHp,
      },
      { name: t.pass, help: t.passHelp, isDone: this.isPlayed() },
    ];
  });
  /** The step to do now: the first one that is not done. */
  protected readonly now = computed(() => this.steps().findIndex(({ isDone }) => !isDone));
}
