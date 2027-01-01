import { NgComponentOutlet } from '@angular/common';
import {
  Component,
  DestroyRef,
  ElementRef,
  computed,
  effect,
  inject,
  linkedSignal,
  output,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { MAX_SIDE } from '@rules/board';
import { conditionOf, isHeld } from '@rules/conditions';
import { allowance, cellsLeft, healthOf, rise, riseOf, setCells } from '@rules/fight';
import { removeMark } from '@rules/map-state';
import { DEATH_SAVES, powersIn, readRecharge, sentences } from '@rules/sheet';
import { chapterOn, chaptersOn } from '@rules/story';
import { DEMO } from '../../core/demo';
import { glued } from '../../core/french';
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
import { AimPanel } from './aim-panel';
import { DeathSaves } from './death-saves';
import { FogPanel } from './fog-panel';
import { Explorers } from './explorers';
import { FightStore, aimOf } from './fight-store';
import { Group } from './group';
import { Order } from './order';
import { Powers } from './powers';
import { SpellList } from './spell-list';
import { SpellRoll } from './spell-roll';
import { StateEffect } from './state-effect';
import { Target } from './target';
import { ThingPanel } from './thing';

/** The radius of an area that comes from no spell, before the game master changes it, in cells. */
const FREE_SIZE = 3;

/** The panel of the game master: the group, or whose turn it is, or what can be done to what they just clicked. */
@Component({
  selector: 'app-fight-master',
  imports: [
    NgComponentOutlet,
    RouterLink,
    AimPanel,
    CampaignSearch,
    CreatureToken,
    DeathSaves,
    Explorers,
    FogPanel,
    Group,
    Invite,
    Linked,
    MapTale,
    MarkForm,
    Order,
    Portrait,
    Powers,
    SaveStatusLine,
    ShownNow,
    SpellList,
    SpellRoll,
    StateEffect,
    Stepper,
    Stranger,
    Target,
    ThingPanel,
  ],
  templateUrl: './master.html',
  styleUrl: './master.scss',
})
export class Master {
  /** The exploration stops, and the turns begin. */
  readonly start = output();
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
  /** What the button that closes another panel says. */
  protected readonly wayBack = computed(() => {
    const { explore, resume } = this.t().fight;
    return this.store.isExploring() ? explore : resume;
  });
  /** Where the pages opened from here lead back: to the map, and to the pawn they were about. */
  protected readonly from = computed(() => {
    const pawn = this.store.chosen()[0] ?? this.store.active();
    return { ...this.store.from(), pawn: pawn?.id };
  });
  /** What the demo says about the turn being played. */
  protected readonly tips = computed(() =>
    this.store.isExploring() ? null : this.demo?.tips(this.store.mapId()),
  );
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
  /** What getting up costs the active pawn, when it is on the ground. */
  protected readonly rise = computed(() => riseOf(this.store.scene(), this.store.creatures()));
  /** The state whose effect is being read; it closes with the turn. */
  protected readonly explained = linkedSignal<string | undefined, string | null>({
    source: () => this.store.active()?.id,
    computation: () => null,
  });
  /** A player at zero, whose turn is a roll against death; nothing for the others. */
  private readonly dying = computed(() => {
    const hero = this.store.scene().heroes[this.creature()?.id ?? ''];
    return hero && this.health()?.hp === 0 ? hero : undefined;
  });
  protected readonly isDying = computed(() => !!this.dying());
  /** What a player at zero does now: roll, or nothing more. */
  protected readonly fate = computed(() => {
    const { fight } = this.t();
    const { name, player } = this.creature()!;
    if ((this.dying()?.deathFailures ?? 0) >= DEATH_SAVES) return fight.isDead(name);
    if ((this.dying()?.deathSuccesses ?? 0) >= DEATH_SAVES) return fight.isSafe(name);
    return fight.rollsNow(player);
  });
  /** The attacks of the one who plays, with all that the sheet says about them. */
  protected readonly attacks = computed(() =>
    (this.creature()?.sheet.attacks ?? []).map(({ name, bonus, damage, range, note: written }) => {
      const { note, recharge } = readRecharge(written);
      const dice = [bonus, damage].filter(Boolean).join(', ');
      const about = sentences(this.t().fight.within(range), note);
      return { name, dice, about, recharge, aim: aimOf(name, range, note) };
    }),
  );
  /** What the one who plays can do besides: written in full for an enemy, behind a button for a player. */
  protected readonly powers = computed(() => {
    const { features = '', feats = '' } = this.creature()?.sheet ?? {};
    return powersIn(glued(features), glued(feats));
  });
  protected readonly spells = computed(() => this.creature()?.sheet.spells ?? []);
  protected readonly isHero = computed(() => this.creature()?.side === 'hero');
  /** Something was chosen: the one who plays is only reminded above it. */
  protected readonly isBusy = computed(
    () =>
      !!this.store.panel() ||
      !!this.store.aim() ||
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

  private readonly content = viewChild.required<ElementRef<HTMLElement>>('content');
  /** What the panel is about: it changes with the turn, and with what was clicked. */
  private readonly subject = computed(() => {
    const { store } = this;
    const clicked = store.chosen()[0]?.id ?? store.mark()?.id ?? !!store.thing();
    const about = store.several() ? 'group' : clicked;
    return [store.active()?.id, store.panel(), !!store.aim(), about].join();
  });

  /** Follows the screens of the players while this panel is open, and reads each subject from its top. */
  constructor() {
    this.invitations.follow(inject(DestroyRef));
    effect(() => {
      this.subject();
      this.content().nativeElement.scrollTop = 0;
    });
  }

  /** Aims an area that comes from no spell: a barrel that explodes, rocks that fall. */
  protected aimFree(): void {
    this.store.startAim({ name: '', shape: 'circle', size: FREE_SIZE });
  }

  /** Tells whether a state is lying on the ground. */
  protected isProne(state: string): boolean {
    return conditionOf(state) === 'prone';
  }

  /** Gets the active pawn up, in exchange for half of its cells. */
  protected getUp(): void {
    this.store.act(rise);
  }

  /** Lets the active pawn cross more cells, or fewer. */
  protected setCells(cells: number): void {
    const pawn = this.store.active();
    if (pawn) this.store.act((scene) => setCells(scene, pawn.id, cells));
  }

  /** Takes a trap or a note away. */
  protected dropMark(markId: string): void {
    this.store.act((scene) => removeMark(scene, markId));
    this.store.clear();
  }

  /** Opens what can be shown to the players. */
  protected prepareShow(): void {
    this.store.part.set('handouts');
    this.store.open('tale');
  }
}
