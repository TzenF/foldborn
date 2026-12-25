/** The landscapes drawn one by one. */
export const DRAWN = [
  'medieval',
  'space',
  'ruins',
  'sea',
  'jungle',
  'neon',
  'forest',
  'desert',
  'ice',
  'volcano',
] as const;
export type Drawn = (typeof DRAWN)[number];

/** What a landscape can be composed of: a place, what was built there, and the light. */
export const PLACES = [
  'plain',
  'forest',
  'mountain',
  'desert',
  'sea',
  'jungle',
  'ice',
  'swamp',
  'cave',
  'space',
] as const;
export const BUILDINGS = [
  'none',
  'castle',
  'town',
  'village',
  'city',
  'neon',
  'palace',
  'spires',
  'base',
  'ruins',
] as const;
export const LIGHTS = ['day', 'dusk', 'night', 'storm'] as const;
export type Place = (typeof PLACES)[number];
export type Building = (typeof BUILDINGS)[number];
export type Light = (typeof LIGHTS)[number];
export interface Composition {
  readonly place: Place;
  readonly building: Building;
  readonly light: Light;
}
export type Composed = `${Place}-${Building}-${Light}`;

/** The landscapes a campaign can take. They only change its colours and its pictures: nothing else depends on them. */
export type World = Drawn | Composed;

/** The compositions offered ready-made, beside the landscapes drawn one by one. */
export const READY = {
  oldTown: 'plain-town-night',
  modernCity: 'sea-city-dusk',
  sandPalace: 'desert-palace-dusk',
  planetCity: 'space-spires-night',
  village: 'plain-village-day',
  fortress: 'mountain-castle-storm',
  swamp: 'swamp-ruins-night',
  polarBase: 'ice-base-day',
  underground: 'cave-ruins-dusk',
  lostCity: 'jungle-ruins-day',
} as const satisfies Record<string, Composed>;
export type Ready = keyof typeof READY;

/** Names the landscape made of these three parts. */
export function compose({ place, building, light }: Composition): Composed {
  return `${place}-${building}-${light}`;
}

/** Every landscape that exists. */
export const WORLDS: readonly World[] = [
  ...DRAWN,
  ...PLACES.flatMap((place) =>
    BUILDINGS.flatMap((building) => LIGHTS.map((light) => compose({ place, building, light }))),
  ),
];

/** Finds the three parts of a composed landscape; nothing for one drawn by hand. */
export function partsOf(world: World): Composition | null {
  if ((DRAWN as readonly string[]).includes(world)) return null;
  const [place, building, light] = world.split('-') as [Place, Building, Light];
  return { place, building, light };
}
