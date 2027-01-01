import { Component, ElementRef, computed, inject, input, output, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  type Difficulty,
  type Foes,
  forecastOf,
  levelOf,
  powerText,
  xpOf,
} from '@rules/difficulty';
import type { Pawn } from '@rules/map-state';
import { Language } from '../../core/language';
import { cursor } from '../../shared/cursor';
import { Gauge } from '../../shared/gauge';

/** In place of the pawns: where the answer of the gauge comes from, enemy by enemy. */
@Component({
  selector: 'app-fight-why',
  imports: [RouterLink, Gauge],
  templateUrl: './fight-why.html',
  styleUrl: './fight-why.scss',
})
export class FightWhy {
  readonly campaignId = input.required<string>();
  readonly mapId = input.required<string>();
  readonly chapter = input<string>();
  readonly fight = input.required<Difficulty>();
  readonly pawns = input.required<readonly Pick<Pawn, 'id' | 'creatureId'>[]>();
  readonly closed = output();
  protected readonly t = inject(Language).texts;
  protected readonly forecast = computed(() => forecastOf(this.fight()));
  /** The enemies, one line for each kind. */
  protected readonly foes = computed(() =>
    this.fight().foes.map(({ creature: { id, name, sheet }, count }) => ({
      id,
      name,
      count,
      xp: sheet.power === null ? null : xpOf(sheet.power),
      // The sheet leads back to this pawn.
      pawn: this.pawns().find(({ creatureId }) => creatureId === id)?.id,
    })),
  );
  /** Who the group is, and what it can face. */
  protected readonly group = computed(() => {
    const { foe } = this.t();
    const levels = this.fight().players.map(({ sheet }) => sheet.level!);
    const who = foe.group(levels.length, Math.min(...levels), Math.max(...levels));
    return foe.budget(who, foe.xp(this.fight().limits[1]));
  });
  protected readonly unknown = computed(() => this.fight().unknown.map(({ name }) => name));
  /** The player in the worst state: an example of what the gauge does not see. */
  protected readonly wounded = computed(() => {
    const [worst] = this.fight()
      .players.map(({ name, sheet: { hp, maxHp } }) => ({ name, hp: hp ?? 0, maxHp: maxHp ?? 0 }))
      .filter(({ hp, maxHp }) => hp < maxHp)
      .sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp);
    return worst && this.t().foe.wounded(worst.name, worst.hp, worst.maxHp);
  });
  private readonly back = viewChild<ElementRef<HTMLButtonElement>>('back');

  /** Puts the cursor in the panel that has just replaced the other one. */
  constructor() {
    cursor()(() => this.back());
  }

  /** Warns about the strongest enemy. */
  protected strongTitle({ creature }: Foes): string {
    const level = levelOf(this.fight().players)!;
    return this.t().foe.strongTitle(powerText(creature.sheet.power!), level);
  }
}
