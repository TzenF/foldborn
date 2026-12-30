import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, inject, input } from '@angular/core';
import { DEATH_SAVES, NUMBERS, changeHp, changeMaxHp } from '@rules/sheet';
import { Language } from '../../../core/language';
import { NumberField, TextField } from '../../../shared/fields';
import { BonusField, Corrected } from '../bonus';
import { HeroStore } from '../hero-store';
import { Pips } from '../../../shared/pips';

/** The strip read during a fight: hit points, armour, initiative, speed. */
@Component({
  selector: 'app-fight',
  imports: [BonusField, Corrected, NgTemplateOutlet, NumberField, Pips, TextField],
  templateUrl: './fight.html',
  styleUrl: './fight.scss',
  host: { '[class]': 'part()' },
})
export class Fight {
  /** What to show: on a phone, the numbers read at every turn stay in sight, and the rest is folded. */
  readonly part = input<'all' | 'top' | 'rest'>('all');
  protected readonly t = inject(Language).texts;
  protected readonly store = inject(HeroStore);
  protected readonly limits = NUMBERS;
  protected readonly deathSaves = DEATH_SAVES;
  protected readonly changeMaxHp = changeMaxHp;
  /** How much of the bar is full, in percent. */
  protected readonly health = computed(() => {
    const { hp, maxHp } = this.store.sheet();
    return hp === null || !maxHp ? 0 : Math.min(100, (100 * hp) / maxHp);
  });

  /** Takes or gives hit points. */
  protected heal(by: number): void {
    this.store.apply((sheet) => changeHp(sheet, by));
  }

  /** Changes the maximum of hit points. */
  protected setMaxHp(maxHp: number | null): void {
    this.store.apply((sheet) => changeMaxHp(sheet, maxHp));
  }
}
