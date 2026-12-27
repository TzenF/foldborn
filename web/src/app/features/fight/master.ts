import { NgComponentOutlet } from '@angular/common';
import { Component, DestroyRef, computed, inject, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MAX_SIDE } from '@rules/board';
import { allowance, cellsLeft, changeFight, healthOf, setCells } from '@rules/fight';
import { isHeld } from '@rules/conditions';
import { removeMark } from '@rules/map-state';
import { chapterOn, chaptersOn } from '@rules/story';
import { DEMO } from '../../core/demo';
import { Invitations } from '../../core/invitations';
import { Language, today } from '../../core/language';
import { CreatureToken } from '../../shared/creature-token';
import { MarkForm } from '../../shared/mark-form';
import { SaveStatusLine } from '../../shared/save-status';
import { Stepper } from '../../shared/stepper';
import { Invite } from '../invite/invite';
import { Linked } from '../invite/linked';
import { Portrait } from '../cast/portrait';
import { ShownNow } from '../handouts/shown-now';
import { MapTale } from '../map-editor/map-tale';
import { CampaignSearch } from '../search/campaign-search';
import { Stranger } from '../names/stranger';
import { FightStore } from './fight-store';
import { Group } from './group';
import { Order } from './order';
import { SpellRoll } from './spell-roll';
import { Target } from './target';
import { ThingPanel } from './thing';

/** The panel of the game master: whose turn it is, or what can be done to what they just clicked. */
@Component({
  selector: 'app-fight-master',
  imports: [
    NgComponentOutlet,
    RouterLink,
    CampaignSearch,
    CreatureToken,
    Group,
    Invite,
    Linked,
    MapTale,
    MarkForm,
    Order,
    Portrait,
    SaveStatusLine,
    ShownNow,
    SpellRoll,
    Stepper,
    Stranger,
    Target,
    ThingPanel,
  ],
  templateUrl: './master.html',
  styleUrl: './master.scss',
})
export class Master {
  readonly finish = output();
  readonly reload = output();
  protected readonly t = inject(Language).texts;
  protected readonly store = inject(FightStore);
  protected readonly invitations = inject(Invitations);
  protected readonly demo = inject(DEMO);
  protected readonly maxCells = MAX_SIDE;
  protected readonly campaignId = computed(() => this.store.campaign.value()?.id ?? '');
  protected readonly creature = computed(() => {
    const pawn = this.store.active();
    return pawn && this.store.creatureOf(pawn);
  });
  /** The one whose portrait can be read: the pawn chosen, else the one who plays. */
  protected readonly person = computed(() => {
    const pawn = this.store.chosen()[0];
    return pawn ? this.store.creatureOf(pawn) : this.creature();
  });
  protected readonly health = computed(() => {
    const pawn = this.store.active();
    return pawn && healthOf(this.store.scene(), this.store.creatures(), pawn);
  });
  /** How many cells the active pawn can cross in all, and how many are left. */
  protected readonly all = computed(() => allowance(this.store.scene(), this.store.creatures()));
  protected readonly left = computed(() => cellsLeft(this.store.scene(), this.store.creatures()));
  /** The state that keeps the active pawn where it is, if any. */
  protected readonly holding = computed(
    () => this.store.active()?.states.find((state) => isHeld({ states: [state] }))?.name,
  );
  /** Something was chosen: the one who plays is only reminded above it. */
  protected readonly isBusy = computed(
    () =>
      !!this.store.panel() ||
      this.store.several() ||
      this.store.chosen().length > 0 ||
      !!this.store.mark() ||
      !!this.store.thing(),
  );
  /** The chapters that happen on this map. */
  protected readonly tales = computed(() =>
    chaptersOn(this.store.mapId(), this.store.campaign.value()?.chapters ?? []),
  );

  /** The chapter being played: whoever is met joins it. */
  protected readonly played = computed(() =>
    chapterOn(this.store.mapId(), this.store.campaign.value()?.chapters ?? [], today()),
  );
  /** True when a chapter of this map has something to show to the players. */
  protected readonly canShow = computed(() => this.tales().some(({ handouts }) => handouts.length));

  /** What the players see in place of the map is already open in the panel of the chapter. */
  protected readonly isShowing = computed(
    () => this.store.panel() === 'tale' && this.store.part() === 'handouts',
  );

  /** Follows the screens of the players for as long as this panel is open. */
  constructor() {
    this.invitations.follow(inject(DestroyRef));
  }

  /** Lets the active pawn cross more cells, or fewer. */
  protected setCells(cells: number): void {
    const pawn = this.store.active();
    if (pawn) this.store.act((scene) => setCells(scene, pawn.id, cells));
  }

  /** Shows the whole map, or only the part where the pawns are. */
  protected toggleWhole(): void {
    this.store.act((scene) => changeFight(scene, { whole: !scene.fight?.whole }));
  }

  /** Takes a trap or a note away. */
  protected dropMark(markId: string): void {
    this.store.act((scene) => removeMark(scene, markId));
    this.store.clear();
  }

  /** Opens what can be shown to the players. */
  protected prepareShow(): void {
    this.store.part.set('handouts');
    this.open('tale');
  }

  /** Opens a panel, or closes it. */
  protected open(panel: 'order' | 'tale' | 'invite' | 'linked' | 'who'): void {
    const wanted = this.store.panel() === panel ? null : panel;
    this.store.clear();
    this.store.panel.set(wanted);
  }
}
