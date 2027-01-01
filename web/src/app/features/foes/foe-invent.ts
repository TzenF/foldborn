import { Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { FIGURES, type Figure, MAX_NAME } from '@rules/campaign';
import { POWERS, hpOf, powerText, xpOf } from '@rules/difficulty';
import { EMPTY_SHEET } from '@rules/sheet';
import { Language } from '../../core/language';
import { CreatureToken } from '../../shared/creature-token';
import { ForecastView } from './forecast';
import { NewFoeStore } from './new-foe-store';

/** The form that invents an enemy: a name, a figure, and a power if the reader wants one. */
@Component({
  selector: 'app-foe-invent',
  imports: [CreatureToken, ForecastView],
  templateUrl: './foe-invent.html',
  styleUrl: './foe-invent.scss',
})
export class FoeInvent {
  /** The name the reader looked for in vain. */
  readonly wanted = input('');
  protected readonly t = inject(Language).texts;
  protected readonly store = inject(NewFoeStore);
  protected readonly figures = FIGURES;
  protected readonly maxName = MAX_NAME;
  protected readonly name = linkedSignal(() => this.wanted().slice(0, MAX_NAME));
  protected readonly figure = signal<Figure>(FIGURES[0]);
  protected readonly power = signal<number | null>(null);
  protected readonly sheet = computed(() => ({ ...EMPTY_SHEET, power: this.power() }));
  /** The powers, each with what it is worth. */
  protected readonly powers = computed(() =>
    POWERS.map((power) => ({
      power,
      text: this.t().foe.powerWorth(powerText(power), this.t().foe.xp(xpOf(power))),
    })),
  );
  /** What the official monsters of that power look like. */
  protected readonly help = computed(() => {
    const { foe } = this.t();
    const power = this.power();
    const hp = power === null ? null : hpOf(power);
    return hp ? `${foe.powerHelp} ${foe.powerHp(powerText(power!), hp[0], hp[2])}` : foe.powerHelp;
  });

  /** Chooses the power; an empty line takes it away. */
  protected setPower(event: Event): void {
    const { value } = event.target as HTMLSelectElement;
    this.power.set(value === '' ? null : Number(value));
  }

  /** Adds the enemy. */
  protected async submit(event: Event): Promise<void> {
    event.preventDefault();
    const name = this.name().trim();
    if (!name) return;
    await this.store.add({ name, figure: this.figure(), imageId: null, sheet: this.sheet() });
  }
}
