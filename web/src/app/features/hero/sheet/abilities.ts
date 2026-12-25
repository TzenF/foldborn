import { Component, booleanAttribute, inject, input } from '@angular/core';
import { ABILITIES, type Ability, MAX_SCORE, trainSave } from '@rules/sheet';
import { Language } from '../../../core/language';
import { NumberField } from '../../../shared/fields';
import { BonusField, Corrected } from '../bonus';
import { HeroStore } from '../hero-store';
import { Training } from '../../../shared/pips';

/** The six abilities, each on a face of the die that rolls them, with its saving throw. */
@Component({
  selector: 'app-abilities',
  imports: [BonusField, Corrected, NumberField, Training],
  templateUrl: './abilities.html',
  styleUrl: './abilities.scss',
  host: { '[class.short]': 'short()' },
})
export class Abilities {
  /** Leaves out the trainings, for an enemy: its saving throws are written as they are. */
  readonly short = input(false, { transform: booleanAttribute });
  protected readonly t = inject(Language).texts;
  protected readonly store = inject(HeroStore);
  protected readonly limits = [1, MAX_SCORE] as const;
  /** Each ability with the two numbers it gives. */
  protected readonly abilities = ABILITIES.map((ability) => ({
    ability,
    mod: `mod.${ability}` as const,
    save: `save.${ability}` as const,
  }));

  /** Changes the score of an ability. */
  protected setScore(ability: Ability, score: number | null): void {
    this.store.set({ abilities: { ...this.store.sheet().abilities, [ability]: score } });
  }

  /** Adds or removes the training of a saving throw. */
  protected train(ability: Ability): void {
    this.store.apply((sheet) => trainSave(sheet, ability));
  }
}
