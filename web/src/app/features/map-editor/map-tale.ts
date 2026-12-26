import {
  Component,
  ElementRef,
  afterRenderEffect,
  computed,
  inject,
  input,
  linkedSignal,
  model,
  output,
} from '@angular/core';
import { type Params, RouterLink } from '@angular/router';
import type { Campaign } from '@rules/campaign';
import { type Noted, castOf } from '@rules/cast';
import type { Extras } from '@rules/clues';
import type { Treasure } from '@rules/loot';
import { type Chapter, chapterOn } from '@rules/story';
import { Language, today } from '../../core/language';
import { Faces } from '../cast/faces';
import { Portrait } from '../cast/portrait';
import { ClueList } from '../clues/clue-list';
import { NoteLoot } from '../loot/note-loot';
import { HandoutList } from '../handouts/handout-list';

/** What can be read beside a map: the text, the clues to tick, or what can be shown to the players. */
export type TalePart = 'text' | 'clues' | 'handouts';
const PARTS: readonly TalePart[] = ['text', 'clues', 'handouts'];

/** The text of a chapter beside the map it happens on, to read while playing. Only the game master has it. */
@Component({
  selector: 'app-map-tale',
  imports: [ClueList, Faces, HandoutList, NoteLoot, Portrait, RouterLink],
  template: `
    @if (chapters().length > 1) {
      <select
        data-testid="which"
        [attr.aria-label]="t().whichChapter"
        (change)="shown.set($any($event.target).value)"
      >
        @for (other of chapters(); track other.id) {
          <option [value]="other.id" [selected]="other.id === shown()">{{ other.name }}</option>
        }
      </select>
    }
    @if (chapter()) {
      <app-faces [creatures]="cast()" [chosen]="who()" (picked)="who.set($event.id)" />
    }
    @if (person(); as person) {
      <app-portrait
        [campaignId]="campaign().id"
        [creature]="person"
        [from]="way()"
        [back]="chapter() ? t().cast.backToText : ''"
        (noted)="noted.emit($event)"
        (closed)="who.set(null)"
      />
    } @else if (chapter(); as chapter) {
      <div class="tabs" role="tablist" [attr.aria-label]="t().handouts.tabsLabel">
        @for (one of parts; track one) {
          <button
            type="button"
            role="tab"
            [attr.data-testid]="'part-' + one"
            [attr.aria-selected]="part() === one"
            (click)="part.set(one)"
          >
            {{ t().handouts.tabs[one] }}
          </button>
        }
      </div>
      @if (part() === 'clues') {
        <app-clue-list
          [campaign]="campaign()"
          [chapterId]="chapter.id"
          (saved)="saved.emit($event)"
        />
        <app-note-loot
          [campaignId]="campaign().id"
          [chapterId]="chapter.id"
          (saved)="found.emit($event)"
        />
      } @else if (part() === 'handouts') {
        <app-handout-list [campaignId]="campaign().id" [chapter]="chapter" />
      } @else {
        <h2>{{ chapter.name }}</h2>
        @if (others().length) {
          <nav aria-labelledby="others">
            <span id="others">{{ t().tale.otherMaps(others().length) }}</span>
            @for (map of others(); track map.id) {
              <a
                class="link"
                data-testid="other-map"
                [routerLink]="['/campaigns', campaign().id, 'maps', map.id]"
                [queryParams]="{ chapter: chapter.id }"
                >{{ map.name }}</a
              >
            }
          </nav>
        }
        @for (passage of chapter.passages; track $index) {
          <section>
            @if (passage.title) {
              <h3>{{ passage.title }}</h3>
            }
            <p>{{ passage.text }}</p>
          </section>
        }
        <a
          class="link"
          [routerLink]="['/campaigns', campaign().id, 'chapters', chapter.id]"
          data-testid="edit-tale"
        >
          {{ t().editChapter }}
        </a>
      }
    }
  `,
  styles: `
    @use 'tokens' as *;

    :host {
      display: grid;
      align-content: start;
      gap: $space-4;
      padding: $space-3 $space-6 $space-6 $space-4;
      background: $color-panel;
      overflow-y: auto;
    }
    select {
      min-height: $control;
      max-width: 100%;
      padding: 0 $space-2;
      border: $line solid $color-soft;
      background: $color-black;
    }
    // Three words side by side, even in the narrow panel of a fight.
    .tabs button {
      flex: auto;
    }
    h2 {
      font-size: $title-md;
      overflow-wrap: anywhere;
    }
    h3 {
      margin-bottom: $space-2;
      font-size: $title-sm;
    }
    nav {
      display: flex;
      flex-wrap: wrap;
      gap: $space-1 $space-4;
    }
    p {
      line-height: 1.5;
      white-space: pre-line;
      overflow-wrap: anywhere;
    }
    a {
      font-weight: 700;
    }
  `,
})
export class MapTale {
  readonly campaign = input.required<Campaign>();
  readonly mapId = input.required<string>();
  readonly chapters = input.required<readonly Chapter[]>();
  /** The chapter to show first. */
  readonly first = input<string>();
  /** The character whose portrait takes the place of the text. */
  readonly who = model<string | null>(null);
  readonly part = model<TalePart>('text');
  /** Where a sheet must lead back, besides the chapter. */
  readonly from = input<Params>({});
  readonly noted = output<Noted>();
  /** What hangs on a chapter, after a clue was ticked or written. */
  readonly saved = output<Extras>();
  /** What the group has, after something was noted. */
  readonly found = output<Treasure>();
  protected readonly parts = PARTS;
  protected readonly t = inject(Language).texts;
  /** The chapter being played, when it happens on this map. */
  private readonly current = computed(
    () => chapterOn(this.mapId(), this.campaign().chapters, today())?.id,
  );
  protected readonly shown = linkedSignal(() => this.first() ?? this.current());
  protected readonly chapter = computed(
    () => this.chapters().find(({ id }) => id === this.shown()) ?? this.chapters()[0],
  );

  /** The other places of the chapter, one click away. */
  protected readonly others = computed(() =>
    (this.chapter()?.mapIds ?? []).flatMap((id) =>
      id === this.mapId() ? [] : (this.campaign().maps.find((map) => map.id === id) ?? []),
    ),
  );

  protected readonly cast = computed(() => {
    const chapter = this.chapter();
    return chapter ? castOf(chapter, this.campaign()) : [];
  });
  protected readonly person = computed(() =>
    this.campaign().creatures.find(({ id }) => id === this.who()),
  );
  protected readonly way = computed(() => ({
    ...this.from(),
    chapter: this.chapter()?.id,
    who: this.who(),
  }));

  /** Reads each chapter, and each portrait, from its beginning. */
  constructor() {
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    afterRenderEffect(() => {
      this.shown();
      this.who();
      this.part();
      host.scrollTop = 0;
    });
  }
}
