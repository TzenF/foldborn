import { Component, computed, inject, input, linkedSignal, output } from '@angular/core';
import {
  BUILDINGS,
  type Composition,
  DRAWN,
  LIGHTS,
  PLACES,
  READY,
  type World,
  compose,
  partsOf,
} from '@rules/worlds';
import { Language } from '../../core/language';
import { pictureOfWorld } from '../../shared/worlds';
import { nameOfWorld } from './names';

/** What the reader starts composing from when the mood was drawn by hand. */
const FIRST: Composition = { place: 'plain', building: 'castle', light: 'day' };

/** Every mood: twenty ready-made ones, and one to compose. The page wears the one chosen at once. */
@Component({
  selector: 'app-moods',
  templateUrl: './moods.html',
  styleUrl: './moods.scss',
  host: { '[attr.data-world]': 'world()' },
})
export class Moods {
  /** The mood the campaign has now. */
  readonly start = input.required<World>();
  readonly taken = output<World>();
  readonly closed = output();
  protected readonly t = inject(Language).texts;
  protected readonly ready: readonly World[] = [...Object.values(READY), ...DRAWN];
  protected readonly pictureOfWorld = pictureOfWorld;
  protected readonly nameOfWorld = nameOfWorld;
  protected readonly world = linkedSignal(() => this.start());
  /** The three parts of the mood, or those it would start from. */
  private readonly parts = computed(() => partsOf(this.world()) ?? FIRST);
  /** The three rows to compose with, each drawn with the two other choices kept. */
  protected readonly rows = computed(() => {
    const { moods } = this.t();
    const parts = this.parts();
    const composed = partsOf(this.world()) !== null;
    return [
      {
        part: 'place',
        title: moods.place,
        items: PLACES.map((place) => ({
          name: moods.places[place],
          world: compose({ ...parts, place }),
          shown: compose({ ...parts, place, building: 'none' }), // nothing built hides the place
          chosen: composed && parts.place === place,
        })),
      },
      {
        part: 'building',
        title: moods.building,
        items: BUILDINGS.map((building) => ({
          name: moods.buildings[building],
          world: compose({ ...parts, building }),
          shown: compose({ ...parts, building }),
          chosen: composed && parts.building === building,
        })),
      },
      {
        part: 'light',
        title: moods.light,
        items: LIGHTS.map((light) => ({
          name: moods.lights[light],
          world: compose({ ...parts, light }),
          shown: compose({ ...parts, light }),
          chosen: composed && parts.light === light,
        })),
      },
    ];
  });
}
