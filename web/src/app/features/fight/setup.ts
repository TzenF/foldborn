import {
  Component,
  DestroyRef,
  ElementRef,
  computed,
  inject,
  output,
  signal,
  viewChild,
  viewChildren,
} from '@angular/core';
import { orderOf, pawnOf, startFight } from '@rules/fight';
import type { Pawn } from '@rules/map-state';
import { DEMO } from '../../core/demo';
import { Invitations } from '../../core/invitations';
import { Language } from '../../core/language';
import { CreatureToken } from '../../shared/creature-token';
import { cursor } from '../../shared/cursor';
import { NumberField } from '../../shared/fields';
import { Invite } from '../invite/invite';
import { FightStore } from './fight-store';

/** Who plays first: the players say their dice, the others wait unless they are let in, and the order builds itself. */
@Component({
  selector: 'app-fight-setup',
  imports: [CreatureToken, Invite, NumberField],
  templateUrl: './setup.html',
  styleUrl: './setup.scss',
})
export class Setup {
  readonly begun = output();
  /** The exploration goes on. */
  readonly back = output();
  protected readonly t = inject(Language).texts;
  protected readonly store = inject(FightStore);
  protected readonly invitations = inject(Invitations);
  protected readonly demo = inject(DEMO);
  protected readonly isInviting = signal(false);
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('inviting');
  protected readonly limits = [-20, 99] as const;
  /** The totals known so far, by pawn. */
  protected readonly totals = signal<Readonly<Record<string, number | null>>>({});
  /** The players' characters: the fight waits for the dice of each of them. */
  protected readonly heroes = computed(() => this.standing(true));
  private readonly others = computed(() => this.standing(false));
  /** No turn will come to these ones. */
  protected readonly waiting = computed(() =>
    this.others().filter(({ id }) => !(id in this.totals())),
  );
  /** These ones play from the first round. */
  protected readonly entered = computed(() =>
    this.others().filter(({ id }) => id in this.totals()),
  );
  protected readonly canAllCome = computed(() =>
    this.waiting().some((pawn) => !this.store.unseen(pawn)),
  );
  protected readonly hasHidden = computed(() =>
    this.waiting().some((pawn) => this.store.unseen(pawn)),
  );
  /** Those who play from the first round and whose total is still unknown. */
  protected readonly missing = computed(() =>
    [...this.heroes(), ...this.entered()]
      .filter(({ id }) => (this.totals()[id] ?? null) === null)
      .map((pawn) => this.store.nameOf(pawn)),
  );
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

  private readonly roll = viewChild<ElementRef<HTMLElement>>('roll');
  private readonly entries = viewChildren<ElementRef<HTMLElement>>('entry');
  private readonly beginning = viewChild<ElementRef<HTMLElement>>('beginning');
  private readonly cursorTo = cursor();

  /** Waits for the first total, and follows the screens of the players while the order is being made. */
  constructor() {
    this.cursorTo(() => this.roll() ?? this.entries()[0]);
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

  /** Lets someone play from the first round; the cursor goes on to the next one. */
  protected letIn(at: number, pawn: Pawn): void {
    this.set(pawn.id, this.store.roll(this.store.creatureOf(pawn)!));
    this.cursorTo(() => this.entries()[at] ?? this.entries().at(-1) ?? this.beginning());
  }

  /** Lets everyone play from the first round, except the hidden ones. */
  protected letAllIn(): void {
    for (const pawn of this.waiting())
      if (!this.store.unseen(pawn))
        this.set(pawn.id, this.store.roll(this.store.creatureOf(pawn)!));
    this.cursorTo(() => this.entries()[0] ?? this.beginning());
  }

  /** Makes someone wait again. */
  protected holdBack(pawnId: string): void {
    this.totals.update(({ [pawnId]: _, ...others }) => others);
    this.cursorTo(() => this.entries()[this.waiting().findIndex(({ id }) => id === pawnId)]);
  }

  /** Begins the fight in front of the players. */
  protected begin(): void {
    this.store.act((scene, creatures) => startFight(scene, creatures, this.known()));
    this.store.forget();
    this.begun.emit();
  }

  /** Lists the pawns that can fight: the players' characters, or all the others. */
  private standing(isHero: boolean): Pawn[] {
    return this.store.onHold().filter(({ creatureId }) => this.store.isHero(creatureId) === isHero);
  }
}
