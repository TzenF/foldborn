import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import {
  type Board,
  MAX_SIDE,
  MIN_SIDE,
  createBoard,
  heightOf,
  isSide,
  resize,
  widthOf,
} from '@rules/board';
import { type Campaign, MAX_NAME } from '@rules/campaign';
import { MODELS, MODEL_KEYS } from '@rules/models';
import { MAP_PLACES, MAP_PLACE_NAMES, type MapPlace, placeOf } from '@rules/places';
import { Api } from '../../core/api';
import { Language } from '../../core/language';
import { Loaded } from '../../core/loaded';
import { BoardView } from '../../shared/board-view';
import { Problem } from '../../shared/problem';
import { CampaignBar } from '../campaign/campaign-bar';

/** Something a map can start from. */
interface Start {
  readonly key: string;
  readonly kind: 'model' | 'empty' | 'copy';
  readonly place: MapPlace;
  readonly board: Board;
  readonly title: string;
  readonly about: string;
  /** The name given to the map, unless the reader writes another. */
  readonly name: string;
}

const EMPTY = { width: 24, height: 15 };

/** The page where a map begins: a ready-made one, just a ground, or a copy of another map. */
@Component({
  selector: 'app-new-map',
  imports: [RouterLink, BoardView, CampaignBar, Problem],
  templateUrl: './new-map.html',
  styleUrl: './new-map.scss',
  host: { '[attr.data-world]': 'campaign.value()?.world' },
})
export class NewMapPage {
  readonly id = input.required<string>();
  /** The chapter the map is drawn for, if any. */
  readonly chapter = input<string>();
  protected readonly t = inject(Language).texts;
  protected readonly campaign = new Loaded<Campaign>();
  protected readonly limits = { name: MAX_NAME, min: MIN_SIDE, max: MAX_SIDE };
  /** The place that goes with the campaign comes first; all the others follow. */
  protected readonly suits = computed(() => placeOf(this.campaign.value()?.world ?? 'medieval'));
  protected readonly places = computed(() => [
    this.suits(),
    ...MAP_PLACE_NAMES.filter((place) => place !== this.suits()),
  ]);
  private readonly picked = signal<MapPlace | 'copy' | null>(null);
  /** The place looked at, or the maps of the campaign. */
  protected readonly shelf = computed(() => this.picked() ?? this.suits());
  protected readonly starts = computed(() => this.startsOf(this.shelf()));
  private readonly key = signal('');
  protected readonly start = computed(
    () => this.starts().find(({ key }) => key === this.key()) ?? this.starts()[0]!,
  );
  protected readonly others = computed(() =>
    this.starts().filter((start) => start !== this.start()),
  );
  /** What the reader wrote; nothing until then, so that each start brings its own name and size. */
  protected readonly name = signal<string | null>(null);
  private readonly size = signal<{ width?: number; height?: number }>({});
  protected readonly board = computed(() => {
    const { board, place } = this.start();
    const { width = widthOf(board), height = heightOf(board) } = this.size();
    return resize(board, width, height, MAP_PLACES[place].ground);
  });
  protected readonly widthOf = widthOf;
  protected readonly heightOf = heightOf;
  protected readonly busy = signal(false);
  protected readonly failed = signal(false);
  /** The map already added, when only its link with the chapter failed. */
  private made: string | null = null;
  private readonly api = inject(Api);
  private readonly router = inject(Router);

  /** Reads the campaign the map will belong to. */
  constructor() {
    effect(() => {
      this.id();
      untracked(() => void this.load());
    });
  }

  /** Reads the campaign. */
  protected async load(): Promise<void> {
    await this.campaign.load(() => this.api.campaign(this.id()));
  }

  /** Opens a place, or the maps of the campaign. */
  protected open(shelf: MapPlace | 'copy'): void {
    this.picked.set(shelf);
    this.pick('');
  }

  /** Chooses where to start from, with its own size. */
  protected pick(key: string): void {
    this.key.set(key);
    this.size.set({});
  }

  /** Changes a side of the map; the picture waits for a possible size. */
  protected measure(field: HTMLInputElement, side: 'width' | 'height'): void {
    const value = field.valueAsNumber;
    if (isSide(value)) this.size.update((size) => ({ ...size, [side]: value }));
  }

  /** Adds the map to the campaign and opens it. */
  protected async take(event: Event, name: string): Promise<void> {
    event.preventDefault();
    if (this.busy()) return;
    this.busy.set(true);
    this.failed.set(false);
    const { place } = this.start();
    try {
      this.made ??= (
        await this.api.addMap(this.id(), { name: name.trim(), place, ...this.board() })
      ).id;
      await this.link(this.made);
      const queryParams = { chapter: this.chapter() };
      await this.router.navigate(['/campaigns', this.id(), 'maps', this.made], { queryParams });
    } catch {
      this.failed.set(true);
    } finally {
      this.busy.set(false);
    }
  }

  /** Links the new map to the chapter it was drawn for, as that chapter is written now. */
  private async link(mapId: string): Promise<void> {
    if (!this.chapter()) return;
    const { chapters } = await this.api.campaign(this.id());
    const chapter = chapters.find(({ id }) => id === this.chapter());
    if (!chapter || chapter.mapIds.includes(mapId)) return;
    const mapIds = [...chapter.mapIds, mapId];
    await this.api.saveChapter(chapter.id, chapter.version, { ...chapter, mapIds });
  }

  /** Lists what a place offers, or the maps that can be copied. */
  private startsOf(shelf: MapPlace | 'copy'): Start[] {
    const t = this.t().start;
    if (shelf === 'copy') {
      return (this.campaign.value()?.maps ?? []).map(({ id, name, place, ground, things }) => ({
        key: id,
        kind: 'copy',
        place,
        board: { ground, things },
        title: name,
        about: t.copyHelp,
        name: t.copyOf(name).slice(0, MAX_NAME),
      }));
    }
    const models = MODEL_KEYS.filter((key) => MODELS[key].place === shelf).map((key): Start => {
      const { ground, things } = MODELS[key];
      const { name, about } = t.models[key];
      return {
        key,
        kind: 'model',
        place: shelf,
        board: { ground, things },
        title: name,
        about,
        name,
      };
    });
    return [
      ...models,
      {
        key: 'empty',
        kind: 'empty',
        place: shelf,
        board: createBoard(EMPTY.width, EMPTY.height, MAP_PLACES[shelf].ground),
        title: t.empty[shelf],
        about: t.emptyHelp,
        name: t.places[shelf],
      },
    ];
  }
}
