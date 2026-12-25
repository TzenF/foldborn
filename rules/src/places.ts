import type { Element, Ground } from './elements.ts';
import { type Building, type Drawn, type Place, type World, partsOf } from './worlds.ts';

interface PlaceKind {
  /** What covers an empty map of this place. */
  readonly ground: Ground;
  /** What the editor offers before everything else. */
  readonly first: readonly Element[];
}

/** Where a fight can happen. It only sorts: every element stays available everywhere. */
export const MAP_PLACES = {
  castle: {
    ground: 'flagstone',
    first: [
      'flagstone',
      'carpet',
      'cobble',
      'stoneWall',
      'door',
      'gate',
      'column',
      'throne',
      'torch',
      'chest',
      'water',
      'bridge',
    ],
  },
  cave: {
    ground: 'caveFloor',
    first: [
      'caveFloor',
      'water',
      'rockWall',
      'stalagmite',
      'crystal',
      'mushroom',
      'bridge',
      'rock',
      'web',
    ],
  },
  mountain: {
    ground: 'dirt',
    first: ['snow', 'dirt', 'chasm', 'rockWall', 'rock', 'fir', 'bridge', 'stalagmite', 'campfire'],
  },
  forest: {
    ground: 'grass',
    first: ['grass', 'dirt', 'water', 'tree', 'fir', 'bush', 'tallGrass', 'rock', 'bridge'],
  },
  plain: {
    ground: 'grass',
    first: ['grass', 'dirt', 'tree', 'barricade', 'tallGrass', 'well', 'rock', 'bush'],
  },
  desert: {
    ground: 'sand',
    first: ['sand', 'dirt', 'water', 'palm', 'cactus', 'rock', 'stoneWall', 'rubble'],
  },
  sea: {
    ground: 'water',
    first: ['water', 'planks', 'bridge', 'mast', 'barrel', 'crate', 'woodWall', 'stairs'],
  },
  jungle: {
    ground: 'grass',
    first: ['grass', 'water', 'palm', 'tree', 'tallGrass', 'bush', 'bridge', 'stoneWall', 'statue'],
  },
  ice: {
    ground: 'snow',
    first: ['snow', 'ice', 'water', 'iceWall', 'fir', 'rock', 'campfire', 'barricade'],
  },
  swamp: {
    ground: 'mud',
    first: ['mud', 'water', 'dirt', 'tree', 'tallGrass', 'mushroom', 'grave', 'web', 'woodWall'],
  },
  village: {
    ground: 'cobble',
    first: [
      'cobble',
      'planks',
      'woodWall',
      'door',
      'window',
      'table',
      'barrel',
      'well',
      'fountain',
    ],
  },
  city: {
    ground: 'asphalt',
    first: [
      'asphalt',
      'roadMarking',
      'flagstone',
      'brickWall',
      'door',
      'window',
      'car',
      'streetlamp',
      'crate',
    ],
  },
  neon: {
    ground: 'metalFloor',
    first: [
      'metalFloor',
      'asphalt',
      'neonWall',
      'airlock',
      'console',
      'machine',
      'streetlamp',
      'car',
      'table',
    ],
  },
  space: {
    ground: 'metalFloor',
    first: ['metalFloor', 'chasm', 'metalWall', 'airlock', 'console', 'pod', 'machine', 'crate'],
  },
  ruins: {
    ground: 'flagstone',
    first: [
      'flagstone',
      'grass',
      'stoneWall',
      'rubble',
      'column',
      'statue',
      'altar',
      'grave',
      'tallGrass',
    ],
  },
  volcano: {
    ground: 'caveFloor',
    first: [
      'caveFloor',
      'lava',
      'rockWall',
      'rock',
      'bridge',
      'stalagmite',
      'crystal',
      'altar',
      'skeleton',
    ],
  },
} as const satisfies Record<string, PlaceKind>;
export type MapPlace = keyof typeof MAP_PLACES;
export const MAP_PLACE_NAMES = Object.keys(MAP_PLACES) as MapPlace[];

const OF_DRAWN: Record<Drawn, MapPlace> = {
  medieval: 'castle',
  space: 'space',
  ruins: 'ruins',
  sea: 'sea',
  jungle: 'jungle',
  neon: 'neon',
  forest: 'forest',
  desert: 'desert',
  ice: 'ice',
  volcano: 'volcano',
};
const OF_BUILDING: Record<Exclude<Building, 'none'>, MapPlace> = {
  castle: 'castle',
  town: 'village',
  village: 'village',
  city: 'city',
  neon: 'neon',
  palace: 'castle',
  spires: 'city',
  base: 'space',
  ruins: 'ruins',
};

/** Finds the kind of map that goes with the landscape of a campaign, to offer it first. */
export function placeOf(world: World): MapPlace {
  const parts = partsOf(world);
  if (!parts) return OF_DRAWN[world as Drawn];
  // Both lists give the same names to the same landscapes.
  return parts.building === 'none' ? (parts.place satisfies Place) : OF_BUILDING[parts.building];
}
