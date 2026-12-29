import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import { type Campaign, creatureOf, nameOf } from '@rules/campaign';
import { lastTime } from '@rules/clues';
import { frameOf, pawnOf } from '@rules/fight';
import { RESTS } from '@rules/rest';
import { currentChapter } from '@rules/story';
import { Api } from '../../core/api';
import { Language, today } from '../../core/language';
import { Loaded } from '../../core/loaded';
import { BoardView } from '../../shared/board-view';
import { CreatureToken } from '../../shared/creature-token';
import { Health } from '../../shared/health';
import { Problem } from '../../shared/problem';
import { tokensOf } from '../../shared/tokens';
import { pictureOf } from '../../shared/worlds';
import { MapCard } from '../maps/map-card';
import { RestStore } from '../rest/rest-store';
import { stateOf } from '../story/state';
import { CampaignBar } from './campaign-bar';

/** How many maps are shown here: the others are on their own page. */
const FEW = 2;

/** A campaign opens on its next session: the chapter, the last time, the group and the maps, on one screen. */
@Component({
  selector: 'app-campaign',
  imports: [RouterLink, BoardView, CampaignBar, CreatureToken, Health, MapCard, Problem],
  templateUrl: './campaign.html',
  styleUrl: './campaign.scss',
  host: { '[attr.data-world]': 'campaign.value()?.world' },
})
export class CampaignPage {
  readonly id = input.required<string>();
  protected readonly language = inject(Language);
  protected readonly t = this.language.texts;
  protected readonly progressOf = stateOf;
  protected readonly pictureOf = pictureOf;
  protected readonly campaign = new Loaded<Campaign>();
  protected readonly heroes = computed(
    () => this.campaign.value()?.creatures.filter(({ side }) => side === 'hero') ?? [],
  );
  /** How many things nobody carries yet. */
  protected readonly waiting = computed(
    () => this.campaign.value()?.loot.filter(({ heroId }) => !heroId).length ?? 0,
  );
  /** The fight that was left before its end, if any. */
  protected readonly played = computed(() => {
    const campaign = this.campaign.value();
    const map = campaign?.maps.find(({ fight }) => fight);
    const pawn = map && pawnOf(map, map.fight?.active);
    const creature = pawn && creatureOf(campaign!.creatures, pawn.creatureId);
    if (!map?.fight || !creature) return null;
    return {
      map,
      round: map.fight.round,
      name: nameOf(creature, pawn),
      tokens: tokensOf(map.pawns, campaign!.creatures),
      frame: frameOf(map, [], false),
    };
  });
  protected readonly rests = RESTS;
  private readonly restStore = inject(RestStore);
  /** The rest just taken here, which can still be undone. */
  protected readonly taken = computed(() => {
    const taken = this.restStore.taken();
    return taken?.campaignId === this.id() ? taken : null;
  });
  /** Why the last rest could not be undone. */
  protected readonly problem = signal<'outdated' | 'failed' | null>(null);
  private readonly chapters = computed(() => this.campaign.value()?.chapters ?? []);
  /** The chapter the reader is preparing. */
  protected readonly chapter = computed(() => currentChapter(this.chapters(), today()));
  /** The chapter played before it, to tell again. */
  protected readonly last = computed(() => {
    const chapter = this.chapter();
    return chapter && lastTime(chapter.id, this.chapters(), today());
  });
  /** What happened the last time, or else how the chapter starts. */
  protected readonly summary = computed(() => this.last()?.summary.trim() ?? '');
  protected readonly opening = computed(
    () => this.chapter()?.passages.find(({ text }) => text.trim())?.text ?? '',
  );
  /** The maps of the chapter, or else the first of the campaign. */
  protected readonly maps = computed(() => {
    const maps = this.campaign.value()?.maps ?? [];
    const here = maps.filter(({ id }) => this.chapter()?.mapIds.includes(id));
    return { isChapter: here.length > 0, few: (here.length ? here : maps).slice(0, FEW) };
  });
  private readonly api = inject(Api);

  /** Reads the campaign again each time the address names another one. */
  constructor() {
    effect(() => {
      this.id();
      untracked(() => void this.load());
    });
  }

  /** Gives every sheet back as it was before the rest. */
  protected async undoRest(): Promise<void> {
    this.problem.set(await this.restStore.undo());
    await this.load();
  }

  /** Reads the campaign. */
  protected async load(): Promise<void> {
    await this.campaign.load(() => this.api.campaign(this.id()));
  }
}
