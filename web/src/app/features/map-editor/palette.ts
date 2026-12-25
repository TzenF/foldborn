import { Component, computed, inject, input, output, signal } from '@angular/core';
import { type Element, FAMILIES, type Family, GROUNDS, THINGS } from '@rules/elements';
import { MAP_PLACES, type MapPlace } from '@rules/places';
import { Language } from '../../core/language';
import { ElementIcon } from '../../shared/drawing';
import { findElements } from './find-elements';

/** Everything that can be drawn: what suits the place first, then a search and every family. */
@Component({
  selector: 'app-palette',
  imports: [ElementIcon],
  templateUrl: './palette.html',
  styleUrl: './palette.scss',
})
export class Palette {
  readonly place = input.required<MapPlace>();
  /** The element being drawn, if any. */
  readonly used = input<Element | null>(null);
  readonly taken = output<Element>();
  protected readonly t = inject(Language).texts;
  protected readonly typed = signal('');
  protected readonly isSearching = computed(() => this.typed().trim() !== '');
  protected readonly found = computed(() => findElements(this.typed(), this.t().scenery));
  protected readonly first = computed((): readonly Element[] => MAP_PLACES[this.place()].first);
  protected readonly count = GROUNDS.length + THINGS.length;
  protected readonly families = Object.entries(FAMILIES) as [Family, readonly Element[]][];
}
