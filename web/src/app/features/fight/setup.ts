import {
  Component,
  DestroyRef,
  ElementRef,
  computed,
  inject,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import type { Side } from '@rules/campaign';
import { orderOf, pawnOf, rollInitiative, startFight } from '@rules/fight';
import { type Pawn, isOut } from '@rules/map-state';
import { DEMO } from '../../core/demo';
import { Invitations } from '../../core/invitations';
import { Language } from '../../core/language';
import { CreatureToken } from '../../shared/creature-token';
import { NumberField } from '../../shared/fields';
import { Invite } from '../invite/invite';
import { FightStore } from './fight-store';

/** Who plays first: the players say their dice, the enemies roll theirs, and the order builds itself. */
@Component({
  selector: 'app-fight-setup',
  imports: [RouterLink, CreatureToken, Invite, NumberField],
  templateUrl: './setup.html',
  styleUrl: './setup.scss',
})
export class Setup {
  readonly begun = output();
  protected readonly t = inject(Language).texts;
  protected readonly store = inject(FightStore);
  protected readonly invitations = inject(Invitations);
  protected readonly demo = inject(DEMO);
  protected readonly isInviting = signal(false);
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('inviting');
  protected readonly limits = [-20, 99] as const;
  /** The totals known so far, by pawn. */
  protected readonly totals = signal<Readonly<Record<string, number | null>>>({});
  protected readonly heroes = computed(() => this.standing('hero'));
  protected readonly foes = computed(() => this.standing('foe'));
  protected readonly others = computed(() => this.standing('other'));
  /** The players and the enemies whose total is still unknown. A neutral character plays only if asked to. */
  protected readonly missing = computed(() => {
    const waiting = [
      ...this.heroes(),
      ...this.foes(),
      ...this.others().filter(({ id }) => id in this.totals()),
    ].filter(({ id }) => (this.totals()[id] ?? null) === null);
    return [...new Set(waiting.map(({ creatureId }) => creatureId))].map((id) => {
      const [first, ...others] = waiting.filter(({ creatureId }) => creatureId === id);
      return others.length
        ? `${this.store.creatureOf(first!)!.name} × ${others.length + 1}`
        : this.store.nameOf(first!);
    });
  });
  protected readonly order = computed(() => {
    const scene = this.store.scene();
    return orderOf(scene, this.store.creatures(), this.known()).map((turn) => ({
      ...turn,
      pawn: pawnOf(scene, turn.pawnId)!,
    }));
  });
  private readonly known = computed(() =>
    Object.fromEntries(
      Object.entries(this.totals()).filter((total): total is [string, number] => total[1] !== null),
    ),
  );

  /** Follows the screens of the players while the order is being made. */
  constructor() {
    this.invitations.follow(inject(DestroyRef));
  }

  /** Shows how to come in. The players see the landscape until the fight begins. */
  protected invite(): void {
    this.isInviting.set(true);
    this.dialog().nativeElement.showModal();
  }

  /** Writes the total of a pawn. */
  protected set(pawnId: string, total: number | null): void {
    this.totals.update((totals) => ({ ...totals, [pawnId]: total }));
  }

  /** Rolls the dice of some pawns. */
  protected roll(pawns: readonly Pawn[]): void {
    for (const pawn of pawns)
      this.set(pawn.id, rollInitiative(this.store.creatureOf(pawn)!, Math.random));
  }

  /** Takes the turn of a neutral character away. */
  protected drop(pawnId: string): void {
    this.totals.update(({ [pawnId]: _, ...others }) => others);
  }

  /** Begins the fight in front of the players. */
  protected begin(): void {
    this.store.act((scene, creatures) => startFight(scene, creatures, this.known()));
    this.store.forget();
    this.begun.emit();
  }

  /** Lists the pawns of one side that can fight, in the order of the campaign. */
  private standing(side: Side): Pawn[] {
    const pawns = this.store.scene().pawns.filter((pawn) => !isOut(pawn));
    return this.store
      .creatures()
      .filter((creature) => creature.side === side)
      .flatMap(({ id }) =>
        pawns.filter(({ creatureId }) => creatureId === id).sort((a, b) => a.number - b.number),
      );
  }
}
