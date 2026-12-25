import {
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  input,
  untracked,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  type Campaign,
  type CombatMap,
  type Creature,
  creatureOf,
  firstSentence,
  nameOf,
} from '@rules/campaign';
import { frameOf, pawnOf } from '@rules/fight';
import { currentChapter } from '@rules/story';
import { Api } from '../../core/api';
import { CampaignSave, canLeave } from '../../core/autosave';
import { Language, today } from '../../core/language';
import { Loaded } from '../../core/loaded';
import { BoardView } from '../../shared/board-view';
import { CreatureDialog } from '../../shared/creature-dialog';
import { CreatureToken } from '../../shared/creature-token';
import { TextField } from '../../shared/fields';
import { LanguageSwitch } from '../../shared/language-switch';
import { Place } from '../../shared/place';
import { Problem } from '../../shared/problem';
import { SaveStatusLine } from '../../shared/save-status';
import { tokensOf } from '../../shared/tokens';
import { pictureOf } from '../../shared/worlds';
import { CampaignSearch } from '../search/campaign-search';
import { stateOf } from '../story/state';

/** A campaign: its players first, then its story, its maps and the enemies planned. */
@Component({
  selector: 'app-campaign',
  imports: [
    RouterLink,
    BoardView,
    CampaignSearch,
    CreatureDialog,
    CreatureToken,
    LanguageSwitch,
    Place,
    Problem,
    SaveStatusLine,
    TextField,
  ],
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
  protected readonly firstSentence = firstSentence;
  protected readonly campaign = new Loaded<Campaign>();
  protected readonly heroes = computed(() => this.creatures('hero'));
  protected readonly foes = computed(() => this.creatures('foe'));
  protected readonly others = computed(() => this.creatures('other'));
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
  /** The chapter the reader is preparing, and how it starts. */
  protected readonly chapter = computed(() =>
    currentChapter(this.campaign.value()?.chapters ?? [], today()),
  );
  protected readonly opening = computed(
    () => this.chapter()?.passages.find(({ text }) => text.trim())?.text ?? '',
  );
  protected readonly search = viewChild(CampaignSearch);
  private readonly api = inject(Api);
  protected readonly save = new CampaignSave(this.api, {
    name: '',
    universe: '',
    world: 'medieval',
    imageId: null,
    useImage: false,
    ready: true,
  });

  /** Reads the campaign again each time the address names another one. */
  constructor() {
    effect(() => {
      this.id();
      untracked(() => void this.load());
    });
    inject(DestroyRef).onDestroy(() => this.save.close());
  }

  /** Reads the campaign. */
  protected async load(): Promise<void> {
    await this.campaign.load(() => this.api.campaign(this.id()));
    const campaign = this.campaign.value();
    if (campaign) this.save.read(campaign);
  }

  /** Lets the reader leave once the universe is saved. */
  canLeave(): Promise<boolean> {
    return canLeave([this.save], this.t().leaveUnsaved);
  }

  /** Sums up who a player is: "Rogue, level 5". */
  protected roleOf({ sheet }: Creature): string {
    const level = sheet.level === null ? '' : this.t().level(sheet.level);
    return [sheet.role, level].filter(Boolean).join(', ');
  }

  /** Sums up how a player is doing, and who plays them. */
  protected stateOf({ sheet, player }: Creature): string {
    const { hp, maxHp } = sheet;
    const health = hp === null || maxHp === null ? '' : this.t().hpOf(hp, maxHp);
    return [health, player && this.t().playedByName(player)].filter(Boolean).join(', ');
  }

  /** Counts the enemies waiting on a map, by name. */
  protected summary(map: CombatMap): string {
    return this.foes()
      .map(({ id, name }) => ({
        name,
        count: map.pawns.filter((pawn) => pawn.creatureId === id).length,
      }))
      .filter(({ count }) => count)
      .map(({ name, count }) => `${name} × ${count}`)
      .join(', ');
  }

  /** Shows a creature that was just added. */
  protected addCreature(creature: Creature): void {
    this.campaign.value.update((campaign) =>
      campaign ? { ...campaign, creatures: [...campaign.creatures, creature] } : campaign,
    );
  }

  /** Lists the creatures of one side. */
  private creatures(side: Creature['side']): Creature[] {
    return this.campaign.value()?.creatures.filter((creature) => creature.side === side) ?? [];
  }
}
