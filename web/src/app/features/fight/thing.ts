import { Component, computed, inject, input } from '@angular/core';
import type { Cell } from '@rules/board';
import { type Thing, effectOf, turned } from '@rules/elements';
import { changeThing } from '@rules/fight';
import { Language } from '../../core/language';
import { ElementIcon } from '../../shared/drawing';
import { FightStore } from './fight-store';

/** What the game master can do to a door, a wall or a table: open it, break it, take it away. */
@Component({
  selector: 'app-fight-thing',
  imports: [ElementIcon],
  template: `
    <div class="what">
      <app-element-icon [element]="thing()" />
      <div>
        <h2 data-testid="thing">{{ t().scenery.elements[thing()] }}</h2>
        <p class="soft">{{ t().scenery.effects[effect()] }}</p>
      </div>
    </div>
    @if (canTurn()) {
      <button type="button" class="button button-main" data-testid="turn" (click)="change('turn')">
        {{ effect() === 'open' ? t().fight.open : t().fight.shut }}
      </button>
    }
    @if (thing() !== 'rubble') {
      <button type="button" class="button" data-testid="break" (click)="change('break')">
        {{ t().fight.break }}
      </button>
    }
    <button type="button" class="button" data-testid="take-away" (click)="change('remove')">
      {{ t().fight.takeAway }}
    </button>
    <p class="soft">{{ t().fight.thingHelp }}</p>
  `,
  styles: `
    @use 'tokens' as *;

    :host {
      display: grid;
      gap: $space-3;
    }
    .what {
      display: flex;
      align-items: center;
      gap: $space-4;
    }
    app-element-icon {
      flex: none;
      width: 4.5rem;
    }
    h2 {
      font-size: $title-md;
      overflow-wrap: anywhere;
    }
    p {
      line-height: 1.3;
    }
  `,
})
export class ThingPanel {
  readonly thing = input.required<Thing>();
  readonly cell = input.required<Cell>();
  protected readonly t = inject(Language).texts;
  protected readonly effect = computed(() => effectOf(this.thing()));
  protected readonly canTurn = computed(() => !!turned(this.thing()));
  private readonly store = inject(FightStore);

  /** Changes what stands on the cell. The turn goes on. */
  protected change(how: 'turn' | 'break' | 'remove'): void {
    this.store.act((scene) => changeThing(scene, this.cell(), how));
  }
}
