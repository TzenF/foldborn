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
import { unexplored } from '@rules/fog';
import { type Fog, fitFog } from '@rules/map-state';
import { MODELS, MODEL_KEYS } from '@rules/models';
import type { Picture } from '@rules/picture';
import { MAP_PLACES, MAP_PLACE_NAMES, type MapPlace, placeOf } from '@rules/places';
import { Api } from '../../core/api';
import { Files } from '../../core/files';
import { Language } from '../../core/language';
import { Loaded } from '../../core/loaded';
import { BoardView } from '../../shared/board-view';
import { Problem } from '../../shared/problem';
import { CampaignBar } from '../campaign/campaign-bar';
import { OwnPicture } from './own-picture';

/** Something a map can start from. */
interface Start {
  readonly key: string;
  readonly kind: 'model' | 'empty' | 'copy';
  readonly place: MapPlace;
  readonly board: Board;
  /** What a copied map is drawn on, and how it hides itself. */
  readonly picture: Picture | null;
  readonly fog: Fog | null;
  readonly title: string;
  readonly about: string;
  /** The name given to the map, unless the reader writes another. */
  readonly name: string;
}

const EMPTY = { width: 24, height: 15 };
/** A map that starts without a picture, and hides nothing. */
const PLAIN = { picture: null, fog: null };

/** The page where a map begins: a ready-made one, just a ground, or a copy of another map. */
@Component({
  selector: 'app-new-map',
  imports: [RouterLink, BoardView, CampaignBar, OwnPicture, Problem],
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
  /** The same, with the picture it is drawn on, if any. */
  protected readonly drawn = computed(() => ({ ...this.board(), picture: this.start().picture }));
  /** The picture of the reader, opened and ready for its grid. */
  protected readonly own = signal<{ file: File; picture: ImageBitmap } | null>(null);
  protected readonly refusal = signal('');
  protected readonly widthOf = widthOf;
  protected readonly heightOf = heightOf;
  protected readonly busy = signal(false);
  protected readonly failed = signal(false);
  /** The map already added, when only its link with the chapter failed. */
  private made: string | null = null;
  private readonly api = inject(Api);
  private readonly files = inject(Files);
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
    const { place, picture, fog } = this.start();
    const { ground, things } = this.board();
    const map = {
      ...{ name: name.trim(), place, ground, things },
      ...(picture && { pictureId: picture.id }),
      ...(fog && { fog: fitFog(fog, this.board()) }),
    };
    try {
      this.made ??= (await this.api.addMap(this.id(), map)).id;
      await this.enter(this.made);
    } catch {
      this.failed.set(true);
    } finally {
      this.busy.set(false);
    }
  }

  /** Opens a picture of the reader, or says why it cannot be a map. */
  protected async choose(field: HTMLInputElement): Promise<void> {
    const file = field.files?.[0];
    field.value = '';
    if (!file) return;
    const picture = await this.files.openMap(file);
    const { fileProblems, picture: t } = this.t();
    if (typeof picture !== 'string') this.own.set({ file, picture });
    this.refusal.set(
      typeof picture !== 'string' ? '' : picture === 'pdf' ? t.isPdf : fileProblems[picture],
    );
  }

  /** Links the new map to its chapter, then opens it. */
  protected async enter(mapId: string): Promise<void> {
    await this.link(mapId);
    const queryParams = { chapter: this.chapter() };
    await this.router.navigate(['/campaigns', this.id(), 'maps', mapId], { queryParams });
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
      return (this.campaign.value()?.maps ?? []).map(({ id, name, place, ...map }) => ({
        key: id,
        kind: 'copy',
        place,
        board: { ground: map.ground, things: map.things },
        picture: map.picture,
        fog: unexplored(map.fog),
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
        ...PLAIN,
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
        ...PLAIN,
        title: t.empty[shelf],
        about: t.emptyHelp,
        name: t.places[shelf],
      },
    ];
  }
}
