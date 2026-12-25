import { Component, computed, inject, input, output, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { Campaign, CombatMap } from '@rules/campaign';
import { type Chapter, MAX_MAPS } from '@rules/story';
import { Language } from '../../core/language';
import { BoardView } from '../../shared/board-view';

/** The maps a chapter happens on: one click opens them, and others can be linked or drawn from here. */
@Component({
  selector: 'app-chapter-maps',
  imports: [RouterLink, BoardView],
  templateUrl: './chapter-maps.html',
  styleUrl: './chapter-maps.scss',
})
export class ChapterMaps {
  readonly campaign = input.required<Campaign>();
  readonly chapter = input.required<Chapter>();
  /** The maps of the chapter, after one was linked or taken out. */
  readonly changed = output<readonly string[]>();
  protected readonly t = inject(Language).texts;
  /** True while the reader chooses a map to link. */
  protected readonly choosing = signal(false);
  protected readonly linked = computed(() =>
    this.chapter().mapIds.flatMap((id) => this.campaign().maps.find((map) => map.id === id) ?? []),
  );
  protected readonly others = computed(() =>
    this.campaign().maps.filter(({ id }) => !this.chapter().mapIds.includes(id)),
  );
  protected readonly isFull = computed(() => this.chapter().mapIds.length >= MAX_MAPS);

  /** Counts the enemies on a map. */
  protected foesOn({ pawns }: CombatMap): number {
    const foes = this.campaign().creatures.filter(({ side }) => side === 'foe');
    return pawns.filter(({ creatureId }) => foes.some(({ id }) => id === creatureId)).length;
  }

  /** Links one more map. */
  protected link(id: string): void {
    this.changed.emit([...this.chapter().mapIds, id]);
    this.choosing.set(false);
  }

  /** Takes a map out of the chapter; it stays in the campaign. */
  protected unlink(id: string): void {
    this.changed.emit(this.chapter().mapIds.filter((other) => other !== id));
  }
}
