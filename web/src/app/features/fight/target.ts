import { Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MAX_NAME, MAX_WORDS } from '@rules/campaign';
import {
  addState,
  changeHero,
  heal,
  healthOf,
  hurt,
  joinFight,
  removeState,
  rollInitiative,
  setOut,
  wordOf,
} from '@rules/fight';
import { MAX_ROUNDS, MAX_STATES, type Pawn, changePawn, isOut } from '@rules/map-state';
import { DEATH_SAVES, NUMBERS } from '@rules/sheet';
import { Language } from '../../core/language';
import { CreatureToken } from '../../shared/creature-token';
import { NumberField, TextField } from '../../shared/fields';
import { Pips } from '../../shared/pips';
import { FightStore } from './fight-store';
import { SpellKept } from './spell-kept';
import { StateEffect } from './state-effect';

/** What the game master can do to one pawn: hurt it, heal it, give it a state, hide it. */
@Component({
  selector: 'app-fight-target',
  imports: [RouterLink, CreatureToken, NumberField, Pips, SpellKept, StateEffect, TextField],
  templateUrl: './target.html',
  styleUrl: './target.scss',
})
export class Target {
  readonly pawn = input.required<Pawn>();
  protected readonly t = inject(Language).texts;
  protected readonly store = inject(FightStore);
  protected readonly saves = DEATH_SAVES;
  protected readonly limits = {
    points: NUMBERS.hp,
    rounds: [1, MAX_ROUNDS] as const,
    states: MAX_STATES,
    name: MAX_NAME,
    word: MAX_WORDS,
  };
  private readonly pawnId = computed(() => this.pawn().id);
  /** The points typed go away with the pawn they were for. */
  protected readonly points = linkedSignal<string, number | null>({
    source: this.pawnId,
    computation: () => null,
  });
  protected readonly isAdding = linkedSignal({ source: this.pawnId, computation: () => false });
  /** The state whose effect is being read. */
  protected readonly explained = linkedSignal<string, string | null>({
    source: this.pawnId,
    computation: () => null,
  });
  protected readonly rounds = signal<number | null>(null);
  protected readonly creature = computed(() => this.store.creatureOf(this.pawn()));
  protected readonly isOut = computed(() => isOut(this.pawn()));
  protected readonly health = computed(() =>
    healthOf(this.store.scene(), this.store.creatures(), this.pawn()),
  );
  /** How a player is doing; nothing for the others. */
  protected readonly hero = computed(() => this.store.scene().heroes[this.pawn().creatureId]);
  protected readonly isDown = computed(() => !!this.hero() && this.health().hp === 0);
  protected readonly share = computed(() => {
    const { hp, maxHp } = this.health();
    return hp === null || !maxHp ? null : Math.min(100, (100 * hp) / maxHp);
  });
  /** What the players read by themselves, without a word of the game master. */
  protected readonly usual = computed(() => {
    const word = wordOf(this.store.scene(), this.store.creatures(), this.pawn());
    return word ? this.t().fight.words[word] : this.t().fight.nothing;
  });
  protected readonly plays = computed(() =>
    this.store.scene().fight?.order.some(({ pawnId }) => pawnId === this.pawnId()),
  );

  /** Takes points from the pawn, or gives some back. */
  protected strike(how: 'hurt' | 'heal'): void {
    const points = this.points();
    if (!points) return;
    const change = how === 'hurt' ? hurt : heal;
    this.store.act((scene, creatures) => change(scene, creatures, this.pawnId(), points));
    this.points.set(null);
  }

  /** Declares the pawn defeated, or puts it back on its feet. */
  protected setOut(out: boolean): void {
    this.store.act((scene) => setOut(scene, this.pawnId(), out));
  }

  /** Ticks a roll against death, or unticks it. */
  protected tick(kind: 'deathSuccesses' | 'deathFailures', by: number): void {
    const { creatureId } = this.pawn();
    const count = Math.min(Math.max(this.hero()![kind] + by, 0), DEATH_SAVES);
    this.store.act((scene) => changeHero(scene, creatureId, { [kind]: count }));
  }

  /** Gives the state that was just written. */
  protected addState(event: Event, name: string): void {
    event.preventDefault();
    const state = { name: name.trim(), rounds: this.rounds() };
    if (!state.name) return;
    this.store.act((scene) => addState(scene, this.pawnId(), state));
    this.isAdding.set(false);
    this.rounds.set(null);
  }

  /** Ends a state. */
  protected removeState(name: string): void {
    this.store.act((scene) => removeState(scene, this.pawnId(), name));
  }

  /** Changes something of the pawn itself. */
  protected set(part: Partial<Pawn>): void {
    this.store.act((scene) => changePawn(scene, this.pawnId(), part));
  }

  /** Lets the pawn play from now on, where its dice put it. */
  protected join(): void {
    const total = rollInitiative(this.creature()!, Math.random);
    this.store.act((scene, creatures) => joinFight(scene, creatures, this.pawnId(), total));
  }
}
