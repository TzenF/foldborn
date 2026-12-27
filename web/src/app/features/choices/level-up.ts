import { Component, computed, inject, linkedSignal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { type Raise, levelUp, nextStep } from '@rules/choices';
import { ABILITIES, NUMBERS } from '@rules/sheet';
import { Language } from '../../core/language';
import { NumberField } from '../../shared/fields';
import { ChoiceStore } from './choice-store';
import { Points } from './points';
import { Written } from './written';

/** What the next level brings to a character, and the button that writes it. */
@Component({
  selector: 'app-level-up',
  imports: [NumberField, Points, RouterLink, Written],
  templateUrl: './level-up.html',
  styleUrl: './level-up.scss',
})
export class LevelUp {
  protected readonly t = inject(Language).texts;
  protected readonly store = inject(ChoiceStore);
  protected readonly abilities = ABILITIES;
  /** How many points an improvement gives. */
  protected readonly given = 2;
  /** The level just reached, once the button was pressed. */
  protected readonly reached = computed(() =>
    this.store.written()?.includes('level') ? this.store.sheet().level : null,
  );
  protected readonly step = computed(() => nextStep(this.store.sheet(), this.store.all()));
  private readonly level = computed(() => this.step()?.level);
  /** The average of the hit die. */
  protected readonly average = computed(() => {
    const hp = this.step()?.hp;
    return hp ? hp.die / 2 + 1 : 0;
  });
  /** What the die gave, or its average; without a known class, the hit points themselves. */
  protected readonly roll = linkedSignal<unknown, number | null>({
    source: () => [this.level(), this.average()].join(),
    computation: () => this.average(),
  });
  protected readonly limits = computed(
    () => [0, this.step()?.hp?.die ?? NUMBERS.maxHp[1]] as const,
  );
  protected readonly more = computed(() => this.step()?.hp?.more ?? 0);
  /** A level always gives a point at least. */
  protected readonly gained = computed(() => {
    const roll = this.roll() ?? 0;
    return this.step()?.hp ? Math.max(1, roll + this.more()) : roll;
  });
  protected readonly points = linkedSignal<number | undefined, Raise>({
    source: this.level,
    computation: () => ({}),
  });

  /** Writes the next level on the sheet. */
  protected go(): void {
    const by = Object.fromEntries(Object.entries(this.points()).filter(([, more]) => more));
    this.store.apply((sheet, choices) => levelUp(sheet, choices, this.gained(), by));
  }
}
