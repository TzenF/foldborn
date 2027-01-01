import { Component, ElementRef, computed, inject, viewChild, viewChildren } from '@angular/core';
import { joinFight, leaveFight, pawnOf, shiftTurn } from '@rules/fight';
import { type Pawn, isOut } from '@rules/map-state';
import { Language } from '../../core/language';
import { CreatureToken } from '../../shared/creature-token';
import { cursor } from '../../shared/cursor';
import { NumberField } from '../../shared/fields';
import { FightStore } from './fight-store';

/** Those who wait for a turn, and the order of the turns, changed by hand while the fight goes on. */
@Component({
  selector: 'app-fight-order',
  imports: [CreatureToken, NumberField],
  template: `
    @let waiting = store.onHold();
    @if (waiting.length) {
      <h2>{{ t().fight.waitFor(waiting.length) }}</h2>
      @for (pawn of waiting; track pawn.id) {
        @let name = store.nameOf(pawn);
        <div class="waiting" data-testid="waiting-pawn">
          <app-creature-token [look]="store.creatureOf(pawn)!" />
          <strong>
            {{ name }}
            @if (store.unseen(pawn); as why) {
              <small>{{ why }}</small>
            }
          </strong>
          <button
            #entry
            type="button"
            class="link"
            data-testid="let-in"
            [attr.aria-label]="t().fight.letNameIn(name)"
            (click)="letIn($index, pawn)"
          >
            {{ t().fight.letIn }}
          </button>
        </div>
      }
      @if (canAllCome()) {
        <button type="button" class="button" data-testid="let-all-in" (click)="letAllIn()">
          {{ t().fight.letAllIn }}
        </button>
      }
      @if (hasHidden()) {
        <p class="soft">{{ t().fight.hiddenWait }}</p>
      }
    }
    <h2 #title tabindex="-1">{{ t().fight.order }}</h2>
    @if (!waiting.length) {
      <p class="soft">{{ t().fight.orderHelp }}</p>
    }
    <ol>
      @for (turn of turns(); track turn.pawn.id) {
        <li [class.active]="turn.pawn.id === store.active()?.id" data-testid="place">
          <app-creature-token [look]="turn.creature" />
          <strong>{{ turn.name }}</strong>
          <input
            late
            data-testid="initiative"
            [attr.aria-label]="t().fight.totalOf(turn.name)"
            [limits]="limits"
            [appNumber]="turn.initiative"
            (appNumberChange)="set(turn.pawn.id, $event)"
          />
          <button
            type="button"
            data-testid="earlier"
            [attr.aria-label]="t().fight.earlier(turn.name)"
            [disabled]="$first"
            (click)="shift(turn.pawn.id, -1)"
          >
            <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 13L10 6L16 13" /></svg>
          </button>
          <button
            type="button"
            data-testid="later"
            [attr.aria-label]="t().fight.later(turn.name)"
            [disabled]="$last"
            (click)="shift(turn.pawn.id, 1)"
          >
            <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 7L10 14L16 7" /></svg>
          </button>
          <button
            type="button"
            data-testid="skip"
            [attr.aria-label]="t().fight.skip(turn.name)"
            [disabled]="turns().length < 2"
            (click)="leave(turn.pawn.id)"
          >
            <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 5L15 15M15 5L5 15" /></svg>
          </button>
        </li>
      }
    </ol>
  `,
  styles: `
    @use 'tokens' as *;

    h2 {
      font-size: $title-sm;
    }
    h2:not(:first-child) {
      margin-top: $space-4;
    }
    h2:focus {
      outline: 0; // the cursor only waits there
    }
    .button {
      width: 100%;
      margin-top: $space-3;
    }
    small {
      display: block;
      color: $color-soft;
      font-size: $text-sm;
      font-weight: 400;
    }
    .link {
      flex: none;
      min-height: $control-sm;
      padding: 0 $space-3;
    }
    p {
      margin: $space-1 0 $space-2;
      line-height: 1.25;
    }
    ol {
      margin: 0;
      padding: 0;
      list-style: none;
    }
    li,
    .waiting {
      display: flex;
      align-items: center;
      gap: $space-1;
      min-height: $control;
      border-bottom: $line solid $color-ground;
    }
    .active {
      background: $color-ground;
    }
    app-creature-token {
      flex: none;
      width: 2.125rem;
    }
    strong {
      flex: 1;
      min-width: 0;
      margin-left: $space-1;
      line-height: 1.05;
      overflow-wrap: anywhere;
    }
    input {
      width: 2.75rem;
      height: 2.25rem;
      padding: 0;
      border: $line solid $color-soft;
      background: $color-black;
      font-weight: 700;
      text-align: center;
    }
    li button {
      width: 1.75rem;
      height: 2.5rem;
      padding: $space-1;
      border: 0;
      background: none;
      cursor: pointer;
      &:disabled {
        opacity: 0.3;
        cursor: default;
      }
    }
    svg {
      display: block;
      fill: none;
      stroke: currentColor;
      stroke-width: 2.5;
    }
  `,
})
export class Order {
  protected readonly t = inject(Language).texts;
  protected readonly store = inject(FightStore);
  protected readonly limits = [-20, 99] as const;
  protected readonly turns = computed(() => {
    const scene = this.store.scene();
    return (scene.fight?.order ?? []).flatMap(({ pawnId, initiative }) => {
      const pawn = pawnOf(scene, pawnId);
      const creature = pawn && this.store.creatureOf(pawn);
      if (!creature || isOut(pawn)) return [];
      return { pawn, creature, initiative, name: this.store.nameOf(pawn) };
    });
  });
  /** Someone who waits is in sight of the players: letting everyone in does something. */
  protected readonly canAllCome = computed(() =>
    this.store.onHold().some((pawn) => !this.store.unseen(pawn)),
  );
  protected readonly hasHidden = computed(() =>
    this.store.onHold().some((pawn) => this.store.unseen(pawn)),
  );
  private readonly entries = viewChildren<ElementRef<HTMLElement>>('entry');
  private readonly title = viewChild<ElementRef<HTMLElement>>('title');
  private readonly cursorTo = cursor();

  /** Gives a pawn another total, and the place that goes with it. */
  protected set(pawnId: string, total: number | null): void {
    if (total !== null)
      this.store.act((scene, creatures) => joinFight(scene, creatures, pawnId, total));
  }

  /** Moves a turn one place. */
  protected shift(pawnId: string, by: 1 | -1): void {
    this.store.act((scene) => shiftTurn(scene, pawnId, by));
  }

  /** Takes a turn away. */
  protected leave(pawnId: string): void {
    this.store.act((scene) => leaveFight(scene, pawnId));
  }

  /** Gives a turn to someone who waits; the cursor goes on to the next one. */
  protected letIn(at: number, pawn: Pawn): void {
    this.store.letIn(pawn);
    this.cursorTo(() => this.entries()[at] ?? this.entries().at(-1) ?? this.title());
  }

  /** Gives a turn to everyone who waits, except the hidden ones. */
  protected letAllIn(): void {
    this.store.letAllIn();
    this.cursorTo(() => this.title());
  }
}
