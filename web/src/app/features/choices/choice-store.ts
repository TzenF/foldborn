import { Injectable, computed, inject, signal } from '@angular/core';
import {
  type Choice,
  type ChoiceKind,
  allChoices,
  changedParts,
  chosenOn,
  magicAt,
  offered,
} from '@rules/choices';
import { type CreationStep, stepAfter, waitsOf } from '@rules/creation';
import { readyChoices } from '@rules/ready';
import type { Sheet } from '@rules/sheet';
import { Language } from '../../core/language';
import { HeroStore } from '../hero/hero-store';

/** What a character can choose, what it already chose, and the last change made to its sheet, to undo it. */
@Injectable()
export class ChoiceStore {
  private readonly hero = inject(HeroStore);
  private readonly language = inject(Language);
  readonly sheet = this.hero.sheet;
  readonly own = computed(() => this.hero.campaign.value()?.choices ?? []);
  readonly hidden = computed(() => this.hero.campaign.value()?.hidden ?? []);
  /** Everything that exists, even what this campaign does not offer: a sheet may already have it. */
  readonly all = computed(() => allChoices(readyChoices(this.language.code()), this.own()));
  readonly chosen = computed(() => chosenOn(this.sheet(), this.all()));
  /** What the class of the character can cast at its level. */
  readonly magic = computed(() =>
    magicAt(this.chosen().role?.casting ?? null, this.sheet().level ?? 1),
  );
  /** What each step of the creation still waits for. */
  readonly waits = computed(() => waitsOf(this.sheet(), this.all(), this.hidden()));
  /** The sheet as it was before the last change. */
  private readonly before = signal<Sheet | null>(null);
  /** The parts of the sheet that the last change wrote; null when there is nothing to undo. */
  readonly written = computed(() => {
    const before = this.before();
    return before && changedParts(before, this.sheet());
  });

  /** Lists what the campaign offers of one kind. */
  offered(kind: ChoiceKind): Choice[] {
    return offered(this.all(), kind, this.hidden());
  }

  /** Tells whether a step of a player's character waits for nothing. An enemy has no steps. */
  isDone(step: CreationStep): boolean {
    return this.hero.hero()?.side === 'hero' && !this.waits()[step];
  }

  /** Finds the step that comes after another; none once everything is chosen. */
  after(step: CreationStep): CreationStep | null {
    return stepAfter(this.waits(), step);
  }

  /** Changes the sheet, and remembers how it was. */
  apply(change: (sheet: Sheet, choices: readonly Choice[]) => Sheet): void {
    const before = this.sheet();
    this.hero.apply((sheet) => change(sheet, this.all()));
    this.before.set(before);
  }

  /** Puts the sheet back as it was before the last change. */
  undo(): void {
    const before = this.before();
    if (before) this.hero.apply(() => before);
    this.forget();
  }

  /** Stops offering to undo. */
  forget(): void {
    this.before.set(null);
  }
}
