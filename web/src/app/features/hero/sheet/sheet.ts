import { Component, computed, inject, input } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { MAX_NAME } from '@rules/campaign';
import { pointsToPlace } from '@rules/choices';
import { MAX_LEVEL, NUMBERS } from '@rules/sheet';
import { Api } from '../../../core/api';
import { CreatureToken } from '../../../shared/creature-token';
import { NumberField, TextField } from '../../../shared/fields';
import { PdfButton } from '../../../shared/pdf-button';
import { Place } from '../../../shared/place';
import { Problem } from '../../../shared/problem';
import { SaveStatusLine } from '../../../shared/save-status';
import { pictureOf } from '../../../shared/worlds';
import { CampaignBar } from '../../campaign/campaign-bar';
import { ChoiceStore } from '../../choices/choice-store';
import { HeroPage } from '../hero-page';
import { HeroStore } from '../hero-store';
import { Abilities } from './abilities';
import { Attacks } from './attacks';
import { Equipment } from './equipment';
import { Extras } from './extras';
import { Fight } from './fight';
import { Skills } from './skills';

/** The whole sheet of a player. Everything is written where it is read. */
@Component({
  selector: 'app-sheet',
  imports: [
    CampaignBar,
    RouterLink,
    Abilities,
    Attacks,
    CreatureToken,
    Equipment,
    Extras,
    Fight,
    NumberField,
    PdfButton,
    Place,
    Problem,
    SaveStatusLine,
    Skills,
    TextField,
  ],
  providers: [HeroStore, ChoiceStore],
  templateUrl: './sheet.html',
  styleUrl: './sheet.scss',
})
export class SheetPage extends HeroPage {
  /** The map, the pawn and the chapter the reader comes from, if any. */
  readonly map = input<string>();
  readonly pawn = input<string>();
  readonly chapter = input<string>();
  /** The character whose portrait was open there. */
  readonly who = input<string>();
  /** Set when that map is being played. */
  readonly fight = input<string>();
  protected readonly maxName = MAX_NAME;
  protected readonly maxLevel = MAX_LEVEL;
  protected readonly limits = NUMBERS;
  protected readonly pictureOf = pictureOf;
  protected readonly identity = [
    'species',
    'role',
    'subclass',
    'background',
    'alignment',
    'size',
  ] as const;
  protected readonly capacities = ['features', 'feats', 'languages', 'proficiencies'] as const;
  protected readonly story = [
    'past',
    'personality',
    'ideals',
    'bonds',
    'flaws',
    'allies',
    'appearance',
  ] as const;
  /** Sums up who the character is, in one line. */
  protected readonly summary = computed(() => {
    const { species, role, level, background } = this.store.sheet();
    const rank = level === null ? '' : this.t().level(level);
    return [species, [role, rank].filter(Boolean).join(' '), background].filter(Boolean).join(', ');
  });
  /** Opens the identity of a sheet that had none when the page opened; typing never closes it. */
  protected readonly isNew = computed(() => {
    const hero = this.store.heroes().find(({ id }) => id === this.heroId());
    return !hero?.sheet.species && !hero?.sheet.role && hero?.sheet.level === null;
  });
  /** Says the rest: who plays, and a few details. */
  protected readonly details = computed(() => {
    const { alignment, size, xp } = this.store.sheet();
    const player = this.store.hero()?.player;
    return [
      player && this.t().playedByName(player),
      alignment,
      size,
      xp === null ? '' : this.t().sheet.points(xp),
    ]
      .filter(Boolean)
      .join(', ');
  });
  private readonly choices = inject(ChoiceStore);
  /** The points of the background that no ability has received yet: they are easy to forget. */
  protected readonly points = computed(() =>
    pointsToPlace(this.store.sheet(), this.choices.chosen()),
  );
  private readonly api = inject(Api);
  private readonly router = inject(Router);

  /** Puts the player in the trash, with the sheet. */
  protected async remove(): Promise<void> {
    if (!window.confirm(this.t().sheet.confirmRemove) || !(await this.canLeave())) return;
    await this.api.throwAway('creatures', this.heroId());
    await this.router.navigate(['/campaigns', this.id(), 'people']);
  }
}
