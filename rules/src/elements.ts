/** What a cell does to a creature: it walks, slows down, opens a way, falls, or cannot enter. */
export type Effect = 'walk' | 'slow' | 'open' | 'fall' | 'block';

interface Kind {
  /** The character that stands for it in the rows of a map. */
  readonly symbol: string;
  readonly effect: Effect;
  /** It hides the whole cell: drawing another ground there takes it away. */
  readonly full?: true;
}

/** The grounds: every cell has exactly one. */
const GROUND = {
  flagstone: { symbol: 'd', effect: 'walk' },
  cobble: { symbol: 'k', effect: 'walk' },
  planks: { symbol: 'p', effect: 'walk' },
  carpet: { symbol: 'c', effect: 'walk' },
  dirt: { symbol: 't', effect: 'walk' },
  grass: { symbol: 'h', effect: 'walk' },
  caveFloor: { symbol: 'r', effect: 'walk' },
  sand: { symbol: 's', effect: 'walk' },
  snow: { symbol: 'n', effect: 'walk' },
  metalFloor: { symbol: 'm', effect: 'walk' },
  asphalt: { symbol: 'b', effect: 'walk' },
  roadMarking: { symbol: 'j', effect: 'walk' },
  mud: { symbol: 'u', effect: 'slow' },
  ice: { symbol: 'g', effect: 'slow' },
  water: { symbol: 'e', effect: 'slow' },
  lava: { symbol: 'l', effect: 'fall' },
  chasm: { symbol: 'v', effect: 'fall' },
  // The picture of the game master, and two marks on it.
  picture: { symbol: 'i', effect: 'walk' },
  slowMark: { symbol: 'x', effect: 'slow' },
  voidMark: { symbol: 'o', effect: 'fall' },
} as const satisfies Record<string, Kind>;

/** What stands on a ground: a cell has one, or none. */
const THING = {
  stoneWall: { symbol: '#', effect: 'block', full: true },
  woodWall: { symbol: 'W', effect: 'block', full: true },
  rockWall: { symbol: 'R', effect: 'block', full: true },
  metalWall: { symbol: 'M', effect: 'block', full: true },
  brickWall: { symbol: 'B', effect: 'block', full: true },
  iceWall: { symbol: 'I', effect: 'block', full: true },
  neonWall: { symbol: 'N', effect: 'block', full: true },
  palisade: { symbol: 'P', effect: 'block', full: true },
  door: { symbol: '+', effect: 'open', full: true },
  gate: { symbol: 'G', effect: 'open' },
  airlock: { symbol: 'S', effect: 'open', full: true },
  openDoor: { symbol: '/', effect: 'walk' },
  openGate: { symbol: '|', effect: 'walk' },
  openAirlock: { symbol: '_', effect: 'walk' },
  window: { symbol: 'F', effect: 'block', full: true },
  bridge: { symbol: '=', effect: 'walk', full: true },
  stairs: { symbol: 'E', effect: 'walk', full: true },
  table: { symbol: 'T', effect: 'block' },
  chair: { symbol: 'h', effect: 'walk' },
  bed: { symbol: 'L', effect: 'slow' },
  chest: { symbol: '$', effect: 'block' },
  barrel: { symbol: 'U', effect: 'block' },
  crate: { symbol: 'q', effect: 'block' },
  bookcase: { symbol: 'l', effect: 'block' },
  throne: { symbol: 'H', effect: 'block' },
  altar: { symbol: 'z', effect: 'block' },
  campfire: { symbol: 'O', effect: 'block' },
  barricade: { symbol: 'x', effect: 'block' },
  torch: { symbol: '!', effect: 'block' },
  skeleton: { symbol: 's', effect: 'walk' },
  mast: { symbol: 'Z', effect: 'block' },
  rock: { symbol: 'o', effect: 'block' },
  tree: { symbol: 'A', effect: 'block' },
  fir: { symbol: 'Y', effect: 'block' },
  palm: { symbol: 'J', effect: 'block' },
  cactus: { symbol: 'k', effect: 'block' },
  stalagmite: { symbol: '^', effect: 'block' },
  crystal: { symbol: '*', effect: 'block' },
  mushroom: { symbol: 'w', effect: 'block' },
  tallGrass: { symbol: '"', effect: 'slow' },
  bush: { symbol: 'i', effect: 'slow' },
  rubble: { symbol: 'X', effect: 'slow' },
  web: { symbol: '%', effect: 'slow' },
  column: { symbol: 'C', effect: 'block' },
  statue: { symbol: 'a', effect: 'block' },
  grave: { symbol: 't', effect: 'block' },
  well: { symbol: 'f', effect: 'block' },
  fountain: { symbol: 'Q', effect: 'block' },
  console: { symbol: 'K', effect: 'block' },
  pod: { symbol: 'D', effect: 'block' },
  machine: { symbol: 'g', effect: 'block' },
  car: { symbol: 'V', effect: 'block' },
  streetlamp: { symbol: 'y', effect: 'block' },
  wallMark: { symbol: '1', effect: 'block', full: true },
  doorMark: { symbol: '2', effect: 'open', full: true },
  openDoorMark: { symbol: '3', effect: 'walk' },
} as const satisfies Record<string, Kind>;

export type Ground = keyof typeof GROUND;
export type Thing = keyof typeof THING;
export type Element = Ground | Thing;

/** Stands for "nothing on this ground" in the rows of a map. */
export const NOTHING = '.';

/** What the game master says about their own picture, cell by cell. The picture shows it already: the players never see it. */
export const MARKS = [
  'wallMark',
  'doorMark',
  'openDoorMark',
  'slowMark',
  'voidMark',
] as const satisfies readonly Element[];

/** Tells whether an element only goes on the picture of the game master: a mark, or the picture itself. */
export function isOnPicture(element: Element): boolean {
  return element === 'picture' || MARKS.some((mark) => mark === element);
}

const ALL_GROUNDS = Object.keys(GROUND) as Ground[];
const ALL_THINGS = Object.keys(THING) as Thing[];
/** What can be drawn on any map. */
export const GROUNDS = ALL_GROUNDS.filter((ground) => !isOnPicture(ground));
export const THINGS = ALL_THINGS.filter((thing) => !isOnPicture(thing));
const KINDS: Record<Element, Kind> = { ...GROUND, ...THING };
const GROUND_OF = new Map(ALL_GROUNDS.map((ground) => [KINDS[ground].symbol, ground]));
const THING_OF = new Map(ALL_THINGS.map((thing) => [KINDS[thing].symbol, thing]));

/** The families everything is sorted into, for who looks without knowing a name. */
export const FAMILIES = {
  grounds: GROUNDS.filter((ground) => KINDS[ground].effect === 'walk'),
  hazards: ['mud', 'ice', 'water', 'lava', 'chasm', 'tallGrass', 'bush', 'rubble', 'web'],
  walls: [
    'stoneWall',
    'woodWall',
    'rockWall',
    'metalWall',
    'brickWall',
    'iceWall',
    'neonWall',
    'palisade',
    'door',
    'gate',
    'airlock',
    'openDoor',
    'openGate',
    'openAirlock',
    'window',
    'bridge',
    'stairs',
  ],
  furniture: [
    'table',
    'chair',
    'bed',
    'chest',
    'barrel',
    'crate',
    'bookcase',
    'throne',
    'altar',
    'campfire',
    'barricade',
    'torch',
    'skeleton',
    'mast',
  ],
  nature: ['rock', 'tree', 'fir', 'palm', 'cactus', 'stalagmite', 'crystal', 'mushroom'],
  monuments: ['column', 'statue', 'grave', 'well', 'fountain'],
  machines: ['console', 'pod', 'machine', 'car', 'streetlamp'],
} as const satisfies Record<string, readonly Element[]>;
export type Family = keyof typeof FAMILIES;

/** Tells whether an element is a ground; otherwise it stands on one. */
export function isGround(element: Element): element is Ground {
  return element in GROUND;
}

/** Returns the character of an element. */
export function symbolOf(element: Element): string {
  return KINDS[element].symbol;
}

/** Finds a ground from its character. */
export function groundOf(symbol: string | undefined): Ground | undefined {
  return GROUND_OF.get(symbol ?? '');
}

/** Finds a thing from its character. */
export function thingOf(symbol: string | undefined): Thing | undefined {
  return THING_OF.get(symbol ?? '');
}

/** Tells what an element does to a creature. */
export function effectOf(element: Element): Effect {
  return KINDS[element].effect;
}

/** Tells whether a thing hides its whole cell. */
export function isFull(thing: Thing): boolean {
  return KINDS[thing].full === true;
}

/** What closes a way, and what it becomes once open. */
const OPENED: Partial<Record<Thing, Thing>> = {
  door: 'openDoor',
  gate: 'openGate',
  airlock: 'openAirlock',
  doorMark: 'openDoorMark',
};
const CLOSED = new Map(Object.entries(OPENED).map(([closed, open]) => [open, closed as Thing]));

/** Gives a door the other way round: open if it is closed, closed if it is open; nothing for the rest. */
export function turned(thing: Thing): Thing | undefined {
  return OPENED[thing] ?? CLOSED.get(thing);
}

/** Tells whether nobody sees through a thing: a wall or a closed door. One sees through a window and over a table. */
export function isOpaque(thing: Thing): boolean {
  return isFull(thing) && thing !== 'window' && ['block', 'open'].includes(effectOf(thing));
}

/** Tells whether a thing closes a place: a wall, a window, any door. Whoever sees the place sees where it stops. */
export function isEdge(thing: Thing): boolean {
  return isOpaque(thing) || thing === 'window' || turned(thing) !== undefined;
}
