import type { Campaign, CombatMap, Creature } from '@rules/campaign';
import { NO_COINS } from '@rules/loot';
import { NEW_PAWN } from '@rules/map-state';
import { EMPTY_SHEET } from '@rules/sheet';
import type { Handout } from '@rules/handouts';
import { type Chapter, EMPTY_CHAPTER, justAdded } from '@rules/story';

/** Test data shared by the specs. */
export const BRANN: Creature = {
  id: 'brann',
  version: 1,
  side: 'hero',
  name: 'Brann',
  player: 'Jo',
  figure: 'warrior',
  color: 'rust',
  imageId: null,
  pdfId: null,
  pdfName: null,
  sheet: EMPTY_SHEET,
};
export const SKELETON: Creature = {
  ...BRANN,
  id: 'skeleton',
  side: 'foe',
  name: 'Skeleton',
  player: '',
  figure: 'ghoul',
};
/** The rogue of the trials: level 5, dexterity 17. */
export const WREN: Creature = {
  ...BRANN,
  id: 'wren',
  name: 'Wren',
  player: 'Sam',
  figure: 'scav',
  color: 'blue',
  pdfId: 'pdf',
  pdfName: 'wren.pdf',
  sheet: {
    ...EMPTY_SHEET,
    species: 'Halfling',
    role: 'Rogue',
    level: 5,
    abilities: { str: 8, dex: 17, con: 14, int: 13, wis: 12, cha: 15 },
    saves: ['dex', 'int'],
    skills: { stealth: 2, perception: 1 },
    maxHp: 38,
    hp: 24,
  },
};

/** An innkeeper: neither a player nor an enemy. */
export const MIRA: Creature = {
  ...BRANN,
  id: 'mira',
  side: 'other',
  name: 'Mira',
  player: '',
  figure: 'monk',
};

export const CRYPT: CombatMap = {
  id: 'crypt',
  campaignId: 'mill',
  name: 'The crypt',
  version: 1,
  place: 'castle',
  ground: ['dddddd', 'dddddd', 'dddddd', 'dddddd'],
  things: ['######', '#....#', '#....#', '######'],
  pawns: [
    { ...NEW_PAWN, id: 'p1', creatureId: 'brann', number: 1, x: 1, y: 1 },
    { ...NEW_PAWN, id: 'p2', creatureId: 'skeleton', number: 1, x: 3, y: 1 },
  ],
  marks: [],
  fight: null,
  fog: null,
  picture: null,
};

/** What the miller left behind. */
export const LETTER: Handout = {
  id: 'letter',
  name: 'The letter of the miller',
  text: 'Do not go down.',
  imageId: null,
};

/** Three chapters: the first leads to the crypt, or to the village. */
export const MILLER: Chapter = {
  ...justAdded({ ...EMPTY_CHAPTER, id: 'miller', name: 'The miller is gone' }),
  passages: [{ title: '', text: 'Nobody has seen him for nine days.' }],
  dates: ['2026-12-04'],
  choices: [
    { text: 'They go down', to: 'below', taken: false },
    { text: 'They ask the village', to: 'village', taken: false },
  ],
};
export const BELOW: Chapter = {
  ...justAdded({ ...EMPTY_CHAPTER, id: 'below', name: 'Below the mill' }),
  passages: [
    { title: '', text: 'The stairs are wet.' },
    { title: 'The crypt', text: 'Three skeletons sleep.' },
  ],
  mapIds: ['crypt'],
};
export const VILLAGE: Chapter = {
  ...justAdded({ ...EMPTY_CHAPTER, id: 'village', name: 'The village' }),
  choices: [{ text: '', to: null, taken: false }],
};

export const MILL: Campaign = {
  id: 'mill',
  name: 'The Black Mill',
  universe: 'A dark tale. Fog, and a mill.',
  world: 'medieval',
  imageId: null,
  useImage: false,
  ready: true,
  version: 1,
  updatedAt: '2026-12-20T20:00:00Z',
  maps: [CRYPT],
  creatures: [BRANN, SKELETON],
  chapters: [MILLER, BELOW, VILLAGE],
  stateTexts: {},
  names: { lists: [], own: [], thrown: [] },
  loot: [],
  purse: { coins: NO_COINS, share: null },
  choices: [],
  hidden: [],
};
