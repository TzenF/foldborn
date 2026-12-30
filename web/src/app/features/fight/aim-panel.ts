import { Component, computed, inject, input } from '@angular/core';
import { MAX_SIDE } from '@rules/board';
import { SHAPES } from '@rules/effect-area';
import { healthOf } from '@rules/fight';
import { Language } from '../../core/language';
import { CreatureToken } from '../../shared/creature-token';
import { Stepper } from '../../shared/stepper';
import { type Aim, FightStore } from './fight-store';

/** What the game master reads while they aim an area: its shape, its size, and who is in it right now. */
@Component({
  selector: 'app-fight-aim',
  imports: [CreatureToken, Stepper],
  template: `
    <h2 data-testid="aimed">{{ aim().name || t().fight.area }}</h2>
    <p class="soft">{{ aim().name ? t().fight.aimHelp[aim().shape] : t().fight.areaHelp }}</p>
    <div class="shapes" role="group" [attr.aria-label]="t().fight.shape">
      @for (shape of shapes; track shape) {
        <button
          type="button"
          [attr.data-testid]="'shape-' + shape"
          [attr.aria-pressed]="shape === aim().shape"
          (click)="change({ shape })"
        >
          {{ t().fight.shapes[shape] }}
        </button>
      }
    </div>
    <div class="size">
      <span class="soft" id="area-size">{{ t().fight.sizes[aim().shape] }}</span>
      <app-stepper
        aria-labelledby="area-size"
        [value]="aim().size"
        [min]="1"
        [max]="limit"
        [words]="t().fight.length(aim().size)"
        [labels]="t().fight.sizeSteps"
        (changed)="change({ size: $event })"
      />
    </div>
    <h3>{{ t().fight.inside[aim().shape] }}</h3>
    <ul>
      @for (one of touched(); track one.pawn.id) {
        <li data-testid="inside">
          <app-creature-token [look]="one.creature" />
          <strong>{{ store.nameOf(one.pawn) }}</strong>
          <span class="soft">{{ one.hp }}</span>
        </li>
      } @empty {
        <li class="soft" data-testid="nobody">{{ t().fight.nobodyInside }}</li>
      }
    </ul>
  `,
  styles: `
    @use 'tokens' as *;

    h2 {
      margin-bottom: $space-1;
      font-size: $title-md;
      line-height: 1.1;
      overflow-wrap: anywhere;
    }
    h3 {
      margin-bottom: $space-1;
      font-size: $title-sm;
    }
    p {
      margin-bottom: $space-3;
      line-height: 1.25;
    }
    .shapes {
      display: flex;
      margin-bottom: $space-3;
      border: $line solid $color-soft;
      button {
        flex: 1;
        min-height: $control;
        padding: 0;
        border: 0;
        background: none;
        font-weight: 700;
        cursor: pointer;
        &[aria-pressed='true'] {
          background: $color-hero;
          color: $color-ink;
        }
      }
    }
    .size {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: $space-2;
      margin-bottom: $space-4;
    }
    ul {
      margin: 0;
      padding: 0;
      list-style: none;
    }
    li {
      display: flex;
      align-items: center;
      gap: $space-3;
      min-height: $token-sm;
      border-bottom: $line solid $color-ground;
      line-height: 1.1;
    }
    app-creature-token {
      flex: none;
      width: 2.5rem;
    }
    strong {
      flex: 1;
      min-width: 0;
      overflow-wrap: anywhere;
    }
  `,
})
export class AimPanel {
  readonly aim = input.required<Aim>();
  protected readonly t = inject(Language).texts;
  protected readonly store = inject(FightStore);
  protected readonly shapes = SHAPES;
  protected readonly limit = MAX_SIDE;
  /** Who would be hit right now, with what they have left. */
  protected readonly touched = computed(() =>
    this.store.touched().map((pawn) => {
      const { hp } = healthOf(this.store.scene(), this.store.creatures(), pawn);
      return {
        pawn,
        creature: this.store.creatureOf(pawn)!,
        hp: hp === null ? '' : this.t().fight.hp(hp),
      };
    }),
  );

  /** Changes the shape or the size, without moving the area. */
  protected change(part: Partial<Aim>): void {
    this.store.aim.update((aim) => aim && { ...aim, ...part });
  }
}
