import { Component, computed, inject, input } from '@angular/core';
import { forecastOf, powerText, xpOf } from '@rules/difficulty';
import { ABILITIES, powersIn, sentences, signed, valueOf } from '@rules/sheet';
import { glued } from '../../core/french';
import { Language } from '../../core/language';
import { CreatureToken } from '../../shared/creature-token';
import type { Model } from './model';
import { NewFoeStore } from './new-foe-store';

/** The sheet of an enemy, to read before choosing it. */
@Component({
  selector: 'app-foe-view',
  imports: [CreatureToken],
  templateUrl: './foe-view.html',
  styleUrl: './foe-view.scss',
})
export class FoeView {
  readonly model = input.required<Model>();
  protected readonly t = inject(Language).texts;
  private readonly store = inject(NewFoeStore);
  /** What it is: “Undead, medium”. */
  protected readonly about = computed(() => {
    const { sheet, orSmall } = this.model();
    const size = sheet.size && this.t().foe.size(sheet.size, orSmall);
    return [sheet.species, size].filter(Boolean).join(', ');
  });
  /** How hard it is to beat, if it comes alone. */
  protected readonly alone = computed(() => {
    const fight = { ...this.store.fight(), foes: [] };
    const { rank } = forecastOf(fight, { creature: this.model(), count: 1 });
    if (!rank || !fight.players.length) return '';
    return this.t().foe.alone(rank, this.model().isFeminine);
  });
  /** The four numbers of a fight, each with what it comes from. */
  protected readonly numbers = computed(() => {
    const t = this.t();
    const { power, maxHp, hitDice, armor, armorNote, speed } = this.model().sheet;
    // Only how it walks is large: “9 m”, then “flies 24 m”.
    const [pace = '', ...ways] = speed.split(/, (?=\D)/u);
    return [
      {
        name: t.foe.power,
        value: power === null ? '–' : powerText(power),
        note: power === null ? '' : t.foe.xp(xpOf(power)),
      },
      { name: t.sheet.hp, value: maxHp ?? '–', note: hitDice },
      { name: t.sheet.armor, value: armor ?? '–', note: armorNote },
      { name: t.sheet.words.speed, value: pace || '–', note: ways.join(', ') },
    ];
  });
  protected readonly abilities = computed(() =>
    ABILITIES.map((ability) => ({
      name: this.t().foe.shortAbilities[ability],
      bonus: signed(valueOf(this.model().sheet, `mod.${ability}`)),
    })),
  );
  protected readonly attacks = computed(() =>
    this.model().sheet.attacks.map(({ name, bonus, damage, range, note }) => ({
      name,
      dice: [bonus, damage].filter(Boolean).join(', '),
      about: glued(sentences(this.t().fight.within(range), note)),
    })),
  );
  protected readonly powers = computed(() => powersIn(glued(this.model().sheet.features), ''));
}
