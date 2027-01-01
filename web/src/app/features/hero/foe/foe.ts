import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, inject, input } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { MAX_NAME, MAX_WORDS } from '@rules/campaign';
import { NUMBERS } from '@rules/sheet';
import { Api } from '../../../core/api';
import { CreatureToken } from '../../../shared/creature-token';
import { NumberField, TextField } from '../../../shared/fields';
import { Place } from '../../../shared/place';
import { Problem } from '../../../shared/problem';
import { SaveStatusLine } from '../../../shared/save-status';
import { pictureOf } from '../../../shared/worlds';
import { CampaignBar } from '../../campaign/campaign-bar';
import { BonusField, Corrected } from '../bonus';
import { HeroPage } from '../hero-page';
import { HeroStore } from '../hero-store';
import { Abilities } from '../sheet/abilities';
import { Attacks } from '../sheet/attacks';
import { PowerField } from './power-field';

/** The short sheet of an enemy, or of anyone who is not a player: what a fight needs, on one screen. */
@Component({
  selector: 'app-foe',
  imports: [
    CampaignBar,
    NgTemplateOutlet,
    RouterLink,
    Abilities,
    Attacks,
    BonusField,
    Corrected,
    CreatureToken,
    NumberField,
    Place,
    PowerField,
    Problem,
    SaveStatusLine,
    TextField,
  ],
  providers: [HeroStore],
  templateUrl: './foe.html',
  styleUrl: './foe.scss',
})
export class FoePage extends HeroPage {
  /** The map, the pawn and the chapter the reader comes from, if any. */
  readonly map = input<string>();
  readonly pawn = input<string>();
  readonly chapter = input<string>();
  /** The character whose portrait was open there. */
  readonly who = input<string>();
  /** Set when that map is being played. */
  readonly fight = input<string>();
  /** The field the reader came for: `power`, or none. */
  readonly to = input<string>();
  protected readonly maxName = MAX_NAME;
  protected readonly maxWords = MAX_WORDS;
  protected readonly limits = NUMBERS;
  protected readonly traits = ['personality', 'voice', 'wants', 'hides'] as const;
  protected readonly pictureOf = pictureOf;
  /** Someone who is neither a player nor an enemy has the same short sheet. */
  protected readonly isFoe = computed(() => this.store.hero()?.side !== 'other');
  /** Says how many of them wait, map by map. */
  protected readonly places = computed(() => {
    const maps = this.store.campaign.value()?.maps ?? [];
    const { foe } = this.t();
    const lines = maps
      .map(({ name, pawns }) => ({
        name,
        count: pawns.filter(({ creatureId }) => creatureId === this.heroId()).length,
      }))
      .filter(({ count }) => count)
      .map(({ name, count }) => foe.on(count, name));
    return lines.join(', ') || foe.nowhere;
  });
  private readonly api = inject(Api);
  private readonly router = inject(Router);

  /** Changes the hit points: an enemy starts its fight with all of them. */
  protected setHp(maxHp: number | null): void {
    this.store.set({ maxHp, hp: maxHp });
  }

  /** Adds another enemy with the same sheet, and opens it. This one does not change. */
  protected async copy(): Promise<void> {
    const foe = this.store.hero();
    if (!foe || !(await this.canLeave())) return;
    const name = this.t().foe.copyOf(foe.name).slice(0, MAX_NAME);
    const { id } = await this.api.addCreature(this.id(), { ...foe, name });
    await this.router.navigate(['/campaigns', this.id(), 'foes', id]);
  }

  /** Puts the enemy in the trash, with its sheet. */
  protected async remove(): Promise<void> {
    if (
      !window.confirm(this.isFoe() ? this.t().foe.confirmRemove : this.t().fight.confirmOther) ||
      !(await this.canLeave())
    )
      return;
    await this.api.throwAway('creatures', this.heroId());
    await this.router.navigate(['/campaigns', this.id(), 'people']);
  }
}
