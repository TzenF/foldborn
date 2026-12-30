import { Component, ElementRef, computed, inject, signal, viewChild } from '@angular/core';
import { heal, healthOf, hurt } from '@rules/fight';
import { NUMBERS } from '@rules/sheet';
import { Language } from '../../core/language';
import { CreatureToken } from '../../shared/creature-token';
import { cursor } from '../../shared/cursor';
import { NumberField } from '../../shared/fields';
import { CastSlot } from './cast-slot';
import { FightStore } from './fight-store';

/** Several pawns hit at once: each takes everything, or half. One undo gives everything back. */
@Component({
  selector: 'app-fight-group',
  imports: [CastSlot, CreatureToken, NumberField],
  template: `
    <h2 data-testid="chosen">
      {{ store.hasArea() ? t().fight.touched(rows().length) : t().fight.chosen(rows().length) }}
    </h2>
    <p class="soft">{{ store.hasArea() ? t().fight.touchedHelp : t().fight.chosenHelp }}</p>
    @if (store.placed()?.cast; as cast) {
      <app-cast-slot class="reminder" [cast]="cast" [isReminder]="true" />
    }
    <form (submit)="$event.preventDefault(); strike('hurt')">
      <label class="field">
        {{ t().fight.total }}
        <input
          #sum
          data-testid="total"
          [limits]="limits"
          [appNumber]="total()"
          (appNumberChange)="total.set($event)"
        />
      </label>
      @for (row of rows(); track row.pawn.id) {
        <div class="row" data-testid="row">
          <app-creature-token [look]="row.creature" />
          <span class="name">
            <strong>{{ store.nameOf(row.pawn) }}</strong>
            <span class="soft">{{ row.result }}</span>
          </span>
          <span class="share" role="group" [attr.aria-label]="store.nameOf(row.pawn)">
            <button
              type="button"
              data-testid="all"
              [attr.aria-pressed]="!row.isHalf"
              (click)="share(row.pawn.id, false)"
            >
              {{ t().fight.all }}
            </button>
            <button
              type="button"
              data-testid="half"
              [attr.aria-pressed]="row.isHalf"
              (click)="share(row.pawn.id, true)"
            >
              {{ t().fight.half }}
            </button>
          </span>
        </div>
      }
      <button
        type="submit"
        class="button button-main"
        data-testid="hurt-all"
        [disabled]="!total() || !rows().length"
      >
        {{ t().fight.hurtAll(rows().length) }}
      </button>
      <div class="last">
        <button
          type="button"
          class="button"
          data-testid="heal-all"
          [disabled]="!total() || !rows().length"
          (click)="strike('heal')"
        >
          {{ t().fight.healAll }}
        </button>
        @if (store.placed()) {
          <button type="button" class="button" data-testid="aim-again" (click)="store.aimAgain()">
            {{ t().fight.aimAgain }}
          </button>
        }
      </div>
    </form>
  `,
  styles: `
    @use 'tokens' as *;

    h2 {
      margin-bottom: $space-1;
      font-size: $title-md;
    }
    p {
      margin-bottom: $space-3;
      line-height: 1.25;
    }
    .reminder {
      margin-bottom: $space-3;
      padding: $space-3 $space-4;
      border-left: 4px solid $color-hero;
      background: $color-black;
    }
    .last {
      display: flex;
      gap: $space-2;
      .button {
        flex: 1;
        padding: 0 $space-2;
      }
    }
    form {
      display: grid;
      gap: $space-2;
    }
    input {
      display: block;
      width: 100%;
      min-height: 3.25rem;
      padding: $space-1 $space-3;
      border: $line solid $color-soft;
      background: $color-black;
      font-size: $title-sm;
    }
    .row {
      display: flex;
      align-items: center;
      gap: $space-2;
      min-height: 3.75rem;
      border-bottom: $line solid $color-ground;
    }
    app-creature-token {
      flex: none;
      width: 2.5rem;
    }
    .name {
      flex: 1;
      min-width: 0;
      line-height: 1.1;
      overflow-wrap: anywhere;
      > * {
        display: block;
      }
    }
    .share {
      display: flex;
      flex: none;
      border: $line solid $color-soft;
      button {
        min-height: 2.5rem;
        padding: 0 $space-2;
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
  `,
})
export class Group {
  protected readonly t = inject(Language).texts;
  protected readonly store = inject(FightStore);
  protected readonly limits = NUMBERS.hp;
  protected readonly total = signal<number | null>(null);
  /** The pawns that only take half. */
  private readonly halves = signal<ReadonlySet<string>>(new Set());
  /** Each pawn chosen, with what the blow would leave it. */
  protected readonly rows = computed(() =>
    this.store.chosen().map((pawn) => {
      const isHalf = this.halves().has(pawn.id);
      const creatures = this.store.creatures();
      const before = healthOf(this.store.scene(), creatures, pawn).hp;
      const struck = hurt(this.store.scene(), creatures, pawn.id, this.pointsFor(pawn.id));
      const after = struck.pawns.find(({ id }) => id === pawn.id)!;
      const { hp } = healthOf(struck, creatures, after);
      const { defeated, remains, leaves, words } = this.t().fight;
      const isHero = this.store.creatureOf(pawn)?.side === 'hero';
      const end = hp === 0 ? (isHero ? words.dying : defeated.toLowerCase()) : remains(hp ?? 0);
      return {
        pawn,
        creature: this.store.creatureOf(pawn)!,
        isHalf,
        result: before === null ? '' : this.total() ? leaves(before, end) : `${before}`,
      };
    }),
  );

  private readonly sum = viewChild<ElementRef<HTMLElement>>('sum');

  /** Once an area is placed, the total of its dice is the next thing to write. */
  constructor() {
    const cursorTo = cursor();
    if (this.store.placed()) cursorTo(() => this.sum());
  }

  /** Gives a pawn the whole blow, or half of it. */
  protected share(pawnId: string, isHalf: boolean): void {
    this.halves.update((before) => {
      const halves = new Set(before);
      if (isHalf) halves.add(pawnId);
      else halves.delete(pawnId);
      return halves;
    });
  }

  /** Hurts or heals everyone at once. */
  protected strike(how: 'hurt' | 'heal'): void {
    if (!this.total()) return;
    const change = how === 'hurt' ? hurt : heal;
    this.store.act((scene, creatures) =>
      this.store
        .chosen()
        .reduce((struck, { id }) => change(struck, creatures, id, this.pointsFor(id)), scene),
    );
    this.store.clear();
  }

  /** Counts the points for a pawn; half is rounded down, as the rules of the game say. */
  private pointsFor(pawnId: string): number {
    const total = this.total() ?? 0;
    return this.halves().has(pawnId) ? Math.floor(total / 2) : total;
  }
}
