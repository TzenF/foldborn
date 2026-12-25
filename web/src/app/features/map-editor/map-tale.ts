import {
  Component,
  ElementRef,
  afterRenderEffect,
  computed,
  inject,
  input,
  linkedSignal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import type { CombatMap } from '@rules/campaign';
import type { Chapter } from '@rules/story';
import { Language } from '../../core/language';

/** The text of a chapter beside the map it happens on, to read while playing. Only the game master has it. */
@Component({
  selector: 'app-map-tale',
  imports: [RouterLink],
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
    @if (chapter(); as chapter) {
      <h2>{{ chapter.name }}</h2>
      @if (others().length) {
        <nav aria-labelledby="others">
          <span id="others">{{ t().tale.otherMaps(others().length) }}</span>
          @for (map of others(); track map.id) {
            <a
              data-testid="other-map"
              [routerLink]="['/campaigns', campaignId(), 'maps', map.id]"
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
        [routerLink]="['/campaigns', campaignId(), 'chapters', chapter.id]"
        data-testid="edit-tale"
      >
        {{ t().editChapter }}
      </a>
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
  readonly campaignId = input.required<string>();
  readonly mapId = input.required<string>();
  readonly chapters = input.required<readonly Chapter[]>();
  /** Every map of the campaign. */
  readonly maps = input.required<readonly CombatMap[]>();
  /** The chapter to show first. */
  readonly first = input<string>();
  protected readonly t = inject(Language).texts;
  protected readonly shown = linkedSignal(() => this.first() ?? this.chapters()[0]?.id);
  protected readonly chapter = computed(
    () => this.chapters().find(({ id }) => id === this.shown()) ?? this.chapters()[0],
  );

  /** The other places of the chapter, one click away. */
  protected readonly others = computed(() =>
    (this.chapter()?.mapIds ?? []).flatMap((id) =>
      id === this.mapId() ? [] : (this.maps().find((map) => map.id === id) ?? []),
    ),
  );

  /** Reads each chapter from its beginning. */
  constructor() {
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    afterRenderEffect(() => {
      this.shown();
      host.scrollTop = 0;
    });
  }
}
