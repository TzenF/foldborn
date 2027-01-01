import { Component, computed, inject } from '@angular/core';
import { healthOf } from '@rules/fight';
import { Invitations } from '../../core/invitations';
import { Language } from '../../core/language';
import { CreatureToken } from '../../shared/creature-token';
import { OnTable } from '../invite/on-table';
import { FightStore } from './fight-store';

/** What the game master reads while nobody has a turn: how the group is doing, and what a click on the map does. */
@Component({
  selector: 'app-fight-explorers',
  imports: [CreatureToken, OnTable],
  template: `
    @if (isElsewhere()) {
      <app-on-table [mapId]="store.mapId()" />
    }
    <h2>{{ t().fight.group }}</h2>
    <ul data-testid="explorers">
      @for (hero of heroes(); track hero.pawn.id) {
        <li>
          <app-creature-token [look]="hero.creature" />
          <strong>{{ store.nameOf(hero.pawn) }}</strong>
          @if (hero.hp !== null) {
            <span class="soft">
              {{ hero.hp }} {{ hero.maxHp === null ? '' : t().fight.outOf(hero.maxHp) }}
            </span>
          }
        </li>
      } @empty {
        <li class="soft">{{ t().fight.noPlayers }}</li>
      }
    </ul>
    <p>
      <strong>{{ t().fight.moveAnyone }}</strong>&ngsp;<span class="soft">{{
        t().fight.moveAnyoneHelp
      }}</span>
    </p>
  `,
  styles: `
    @use 'tokens' as *;

    app-on-table {
      margin-bottom: $space-4;
      background: $color-black;
    }
    h2 {
      font-size: $title-md;
    }
    ul {
      margin: $space-3 0;
      padding: 0;
      list-style: none;
    }
    li {
      display: flex;
      align-items: center;
      gap: $space-3;
      min-height: 3.125rem;
      border-bottom: $line solid $color-ground;
    }
    app-creature-token {
      flex: none;
      width: 2.625rem;
    }
    strong {
      overflow-wrap: anywhere;
    }
    li strong {
      flex: 1;
      min-width: 0;
      line-height: 1.1;
    }
    p {
      line-height: 1.3;
    }
  `,
})
export class Explorers {
  protected readonly t = inject(Language).texts;
  protected readonly store = inject(FightStore);
  private readonly invitations = inject(Invitations);
  /** The screens of the players are linked, and show something else than this map. */
  protected readonly isElsewhere = computed(() => {
    const now = this.invitations.now();
    const isHere = this.invitations.isShown() && now?.map?.id === this.store.mapId();
    return !!now && !isHere && !this.invitations.showing().handout;
  });
  /** The players' characters on this map, in the order of the campaign. */
  protected readonly heroes = computed(() => {
    const scene = this.store.scene();
    const creatures = this.store.creatures();
    return creatures
      .filter(({ side }) => side === 'hero')
      .flatMap((creature) =>
        scene.pawns
          .filter(({ creatureId }) => creatureId === creature.id)
          .map((pawn) => ({ pawn, creature, ...healthOf(scene, creatures, pawn) })),
      );
  });
}
