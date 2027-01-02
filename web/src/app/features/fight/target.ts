import {
  Component,
  ElementRef,
  computed,
  inject,
  input,
  linkedSignal,
  signal,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { MAX_NAME, MAX_WORDS } from '@rules/campaign';
import { addState, heal, healthOf, hurt, removeState, setOut, wordOf } from '@rules/fight';
import { MAX_ROUNDS, MAX_STATES, type Pawn, changePawn, isOut, removePawn } from '@rules/map-state';
import { NUMBERS } from '@rules/sheet';
import { Language } from '../../core/language';
import { CreatureToken } from '../../shared/creature-token';
import { cursor } from '../../shared/cursor';
import { NumberField, TextField } from '../../shared/fields';
import { DeathSaves } from './death-saves';
import { FightStore } from './fight-store';
import { SpellKept } from './spell-kept';
import { StateEffect } from './state-effect';

/** What the game master can do to one pawn: hurt it, heal it, give it a state, hide it. */
@Component({
  selector: 'app-fight-target',
  imports: [RouterLink, CreatureToken, DeathSaves, NumberField, SpellKept, StateEffect, TextField],
  templateUrl: './target.html',
  styleUrl: './target.scss',
})
export class Target {
  readonly pawn = input.required<Pawn>();
  protected readonly t = inject(Language).texts;
  protected readonly store = inject(FightStore);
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
  /** The shop they keep, if any. */
  protected readonly shop = computed(() =>
    this.store.campaign.value()?.shops.find(({ keeperId }) => keeperId === this.pawn().creatureId),
  );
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
  /** The turns go on without this pawn. */
  protected readonly isWaiting = computed(() =>
    this.store.onHold().some(({ id }) => id === this.pawnId()),
  );
  /** Who plays in the meantime. */
  protected readonly playing = computed(() => {
    const pawn = this.store.active();
    return pawn ? this.store.nameOf(pawn) : '';
  });

  private readonly opener = viewChild<ElementRef<HTMLElement>>('opener');
  private readonly field = viewChild<ElementRef<HTMLElement>>('name');
  private readonly person = viewChild<ElementRef<HTMLElement>>('person');
  private readonly cursorTo = cursor();

  /** Opens the form of a state, or closes it. */
  protected open(isAdding: boolean): void {
    this.isAdding.set(isAdding);
    this.cursorTo(() => this.field() ?? this.opener());
  }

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

  /** Gives the state that was just written. */
  protected addState(event: Event, name: string): void {
    event.preventDefault();
    const state = { name: name.trim(), rounds: this.rounds() };
    if (!state.name) return;
    this.store.act((scene) => addState(scene, this.pawnId(), state));
    this.open(false);
    this.rounds.set(null);
  }

  /** Ends a state. */
  protected removeState(name: string): void {
    this.store.act((scene) => removeState(scene, this.pawnId(), name));
    this.cursorTo(() => this.field() ?? this.opener());
  }

  /** Changes something of the pawn itself. */
  protected set(part: Partial<Pawn>): void {
    this.store.act((scene) => changePawn(scene, this.pawnId(), part));
  }

  /** Lets the pawn play from now on, where its dice put it. */
  protected letIn(): void {
    this.store.letIn(this.pawn());
    this.cursorTo(() => this.person());
  }

  /** Takes the pawn off the map; its sheet stays in the campaign. */
  protected takeOff(): void {
    this.store.act((scene) => removePawn(scene, this.pawnId()));
    this.store.clear();
  }
}
