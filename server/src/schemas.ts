import { MAX_SIDE, MIN_SIDE } from '../../rules/src/board.ts';
import { COLORS, FIGURES, MAX_NAME, MAX_TEXT, MAX_WORDS, SIDES } from '../../rules/src/campaign.ts';
import {
  CASTERS,
  CHOICE_KINDS,
  HIDEABLE,
  HIT_DICE,
  MAX_GAIN,
  MAX_GAINS,
  MAX_KIT,
} from '../../rules/src/choices.ts';
import { MAX_CLUE } from '../../rules/src/clues.ts';
import { MAX_LETTER } from '../../rules/src/handouts.ts';
import { MAX_NOTE } from '../../rules/src/cast.ts';
import { MAX_EFFECT } from '../../rules/src/conditions.ts';
import { POWERS } from '../../rules/src/difficulty.ts';
import { MAX_HIDES } from '../../rules/src/loot.ts';
import { RARITIES } from '../../rules/src/magic.ts';
import {
  MAX_BLOWS,
  MAX_NUMBER,
  MAX_ROUNDS,
  MAX_SIZE,
  MAX_STATES,
} from '../../rules/src/map-state.ts';
import { MAX_PRICE, MAX_WARES } from '../../rules/src/market.ts';
import { MAX_OWN_NAMES, NAME_LISTS } from '../../rules/src/names.ts';
import { MAX_PIECE } from '../../rules/src/picture.ts';
import { MAP_PLACE_NAMES } from '../../rules/src/places.ts';
import {
  ABILITIES,
  BACKGROUND_POINTS,
  BONUSES,
  COINS,
  DEATH_SAVES,
  MAX_BONUS,
  MAX_COINS,
  MAX_LEVEL,
  MAX_LINES,
  MAX_QUANTITY,
  MAX_SCORE,
  NUMBERS,
  SKILL_NAMES,
  SPELL_LEVELS,
  TEXTS,
  WORDS,
} from '../../rules/src/sheet.ts';
import {
  MAX_CAST,
  MAX_CHOICES,
  MAX_DATES,
  MAX_IMPORT,
  MAX_MAPS,
  MAX_PASSAGES,
} from '../../rules/src/story.ts';
import { ITEM_KINDS, MAGIC_KIND_NAMES, MAX_ABOUT } from '../../rules/src/truth.ts';
import { WORLDS } from '../../rules/src/worlds.ts';

type Shape = Record<string, object>;

const NAME = { type: 'string', maxLength: MAX_NAME, pattern: '\\S' };
const SHORT = { type: 'string', maxLength: MAX_WORDS };
const SHORT_SECRET = { type: 'string', maxLength: MAX_HIDES };
const SHORT_NAME = { ...SHORT, pattern: '\\S' };
const TEXT = { type: 'string', maxLength: MAX_TEXT };
const UUID = { type: 'string', format: 'uuid' };
const NO_UUID = { type: ['string', 'null'], format: 'uuid' };
const YES_NO = { type: 'boolean' };
const VERSION = { version: { type: 'integer', minimum: 1 } };

/** Describes a whole number between two limits. */
function whole(minimum: number, maximum: number): object {
  return { type: 'integer', minimum, maximum };
}

/** Describes a whole number that may stay empty. */
function maybe(maximum: number, minimum = 0): object {
  return { type: ['integer', 'null'], minimum, maximum };
}

/** Describes an object in which every property is required, except the optional ones, and no other is allowed. */
function object(properties: Shape, optional: Shape = {}): object {
  const required = Object.keys(properties);
  return {
    type: 'object',
    properties: { ...properties, ...optional },
    required,
    additionalProperties: false,
  };
}

/** Describes an object that may hold some of these names, and no other. */
function some(names: readonly string[], value: object): object {
  return { type: 'object', properties: each(names, value), additionalProperties: false };
}

/** Gives the same description to each of these names. */
function each(names: readonly string[], value: object): Shape {
  return Object.fromEntries(names.map((name) => [name, value]));
}

/** Describes a list of lines; some of their properties may be missing. */
function lines(properties: Shape, maxItems = MAX_LINES, optional: Shape = {}): object {
  return { type: 'array', maxItems, items: object(properties, optional) };
}

const SLOTS = {
  type: 'array',
  minItems: SPELL_LEVELS,
  maxItems: SPELL_LEVELS,
  items: object({ max: whole(0, 9), used: whole(0, 9) }),
};
/** The parts a sheet received last: a page opened before the update does not send them, and must still save. */
const LATE = ['shownName', 'pointsLeft', 'power'];
/** In kilograms. */
const WEIGHT = { type: ['number', 'null'], minimum: 0, maximum: MAX_QUANTITY };
const ABOUT = { type: 'string', maxLength: MAX_ABOUT };
/** What an object really is. */
const TRUTH = object({
  kind: { enum: ITEM_KINDS },
  magic: YES_NO,
  name: SHORT,
  seen: SHORT,
  revealed: YES_NO,
  about: ABOUT,
  attunement: YES_NO,
  price: maybe(MAX_PRICE),
  weight: WEIGHT,
});
const WHOLE_SHEET: Shape = {
  ...each(WORDS, SHORT),
  ...each(TEXTS, TEXT),
  ...Object.fromEntries(
    Object.entries(NUMBERS).map(([name, [least, most]]) => [name, maybe(most, least)]),
  ),
  abilities: object(each(ABILITIES, maybe(MAX_SCORE, 1))),
  pointsLeft: whole(0, BACKGROUND_POINTS),
  power: { enum: [...POWERS, null] },
  saves: { type: 'array', uniqueItems: true, items: { enum: ABILITIES } },
  skills: some(SKILL_NAMES, { enum: [1, 2] }),
  corrected: some(BONUSES, whole(-MAX_BONUS, MAX_BONUS)),
  deathSuccesses: whole(0, DEATH_SAVES),
  deathFailures: whole(0, DEATH_SAVES),
  inspiration: YES_NO,
  attacks: lines({
    name: SHORT,
    bonus: SHORT,
    damage: SHORT,
    range: SHORT,
    note: SHORT,
    secret: YES_NO,
  }),
  spellAbility: { enum: [...ABILITIES, null] },
  slots: SLOTS,
  spells: lines({
    name: SHORT,
    level: whole(0, SPELL_LEVELS),
    effect: SHORT,
    range: SHORT,
    duration: SHORT,
    description: TEXT,
    secret: YES_NO,
  }),
  items: lines(
    {
      name: SHORT,
      quantity: maybe(MAX_QUANTITY),
      weight: WEIGHT,
      magic: YES_NO,
      secret: YES_NO,
      hides: SHORT_SECRET,
    },
    MAX_LINES,
    { lootId: UUID, truth: TRUTH, attuned: YES_NO },
  ),
  coins: object(each(COINS, maybe(MAX_COINS))),
  extras: lines({ name: SHORT, value: SHORT }),
};
const SHEET = {
  ...object(WHOLE_SHEET),
  required: Object.keys(WHOLE_SHEET).filter((name) => !LATE.includes(name)),
};

const CAMPAIGN: Shape = {
  name: NAME,
  universe: TEXT,
  world: { enum: WORLDS },
  imageId: NO_UUID,
  useImage: YES_NO,
  ready: YES_NO,
};

const CHAPTER: Shape = {
  name: NAME,
  passages: lines({ title: SHORT, text: TEXT }, MAX_PASSAGES),
  mapIds: { type: 'array', maxItems: MAX_MAPS, uniqueItems: true, items: UUID },
  creatureIds: { type: 'array', maxItems: MAX_CAST, uniqueItems: true, items: UUID },
  dates: { type: 'array', maxItems: MAX_DATES, items: { type: 'string', format: 'date' } },
  summary: TEXT,
  question: SHORT,
  choices: lines({ text: SHORT, to: NO_UUID, taken: YES_NO }, MAX_CHOICES),
  ending: YES_NO,
};

const CLUE = { type: 'string', maxLength: MAX_CLUE, pattern: '\\S' };
const LETTER = { type: 'string', maxLength: MAX_LETTER };

/** One grid of a map; the rules say which characters mean something (`isBoard`). */
const ROWS = {
  type: 'array',
  maxItems: MAX_SIDE,
  items: { type: 'string', maxLength: MAX_SIDE },
};
const BOARD: Shape = { ground: ROWS, things: ROWS };

/** Everything on a map except the fight; the rules say what is possible (`isMapState`). */
const CELL: Shape = { x: whole(0, MAX_SIDE), y: whole(0, MAX_SIDE) };
const SETTING: Shape = {
  ...BOARD,
  pawns: lines(
    {
      ...CELL,
      id: UUID,
      creatureId: UUID,
      number: whole(1, MAX_NUMBER),
      size: whole(1, MAX_SIZE),
      hidden: YES_NO,
      hp: maybe(NUMBERS.hp[1]),
      states: lines({ name: NAME, rounds: maybe(MAX_ROUNDS, 1) }, MAX_STATES),
      word: SHORT,
      spell: SHORT,
      blows: { type: 'array', maxItems: MAX_BLOWS, items: whole(1, NUMBERS.hp[1]) },
      spent: { type: 'array', maxItems: SPELL_LEVELS, items: whole(0, 9) },
    },
    MAX_SIDE * MAX_SIDE,
  ),
  marks: lines(
    { ...CELL, id: UUID, kind: { enum: ['trap', 'note'] }, text: TEXT, shown: YES_NO },
    MAX_SIDE * MAX_SIDE,
  ),
};
/** What a fight or a rest changes on the sheet of a player. */
const VITALS: Shape = {
  id: UUID,
  ...VERSION,
  hp: maybe(NUMBERS.hp[1]),
  tempHp: maybe(NUMBERS.tempHp[1]),
  deathSuccesses: whole(0, DEATH_SAVES),
  deathFailures: whole(0, DEATH_SAVES),
  slots: SLOTS,
};
const FIGHT = object(
  {
    round: whole(1, 99_999),
    active: UUID,
    order: lines(
      {
        pawnId: UUID,
        initiative: whole(-MAX_BONUS, 999),
        cells: maybe(MAX_SIDE),
        freed: maybe(MAX_SIDE),
      },
      MAX_SIDE * MAX_SIDE,
    ),
    moved: whole(0, 999),
    whole: YES_NO,
    before: object(SETTING),
  },
  { area: lines(CELL, MAX_SIDE * MAX_SIDE) },
);

/** What the players have explored of a map; the rules say whether it has its size (`isFog`). */
const FOG = {
  anyOf: [
    { type: 'null' },
    object({
      on: YES_NO,
      far: maybe(MAX_SIDE, 1),
      seen: { ...ROWS, items: { ...ROWS.items, pattern: '^[o.]*$' } },
    }),
  ],
};

export const BY_ID = object({ id: UUID });
export const BY_PIECE = object({
  id: UUID,
  piece: { type: 'string', pattern: '^\\d{1,5}-\\d{1,5}$' },
});
export const BY_KIND = object({
  id: UUID,
  kind: { enum: ['campaigns', 'maps', 'creatures', 'chapters', 'shops'] },
});
export const FILE_NAME = object({ name: { type: 'string', minLength: 1, maxLength: MAX_WORDS } });

/** What the reader can invent to choose from. */
const CHOICE = object({
  name: NAME,
  about: SHORT,
  role: SHORT,
  size: SHORT,
  speed: SHORT,
  hitDie: { enum: [...HIT_DICE, null] },
  toughness: whole(0, 20),
  saves: { type: 'array', uniqueItems: true, items: { enum: ABILITIES } },
  skillCount: whole(0, SKILL_NAMES.length),
  skills: { type: 'array', uniqueItems: true, items: { enum: SKILL_NAMES } },
  training: TEXT,
  scores: { type: 'array', maxItems: ABILITIES.length, items: whole(1, MAX_SCORE) },
  casting: { enum: [...CASTERS, null] },
  abilities: { type: 'array', uniqueItems: true, items: { enum: ABILITIES } },
  feat: { type: 'string', maxLength: MAX_GAIN },
  armor: {
    anyOf: [
      { type: 'null' },
      object({ base: whole(0, 99), dex: whole(0, 99), plus: { enum: [...ABILITIES, null] } }),
    ],
  },
  items: lines({ name: SHORT, quantity: maybe(MAX_QUANTITY) }, MAX_KIT),
  weapons: lines(
    {
      name: SHORT,
      dice: SHORT,
      type: SHORT,
      range: SHORT,
      note: SHORT,
      ability: { enum: ['str', 'dex', 'best'] },
    },
    MAX_KIT,
  ),
  gold: whole(0, MAX_COINS),
  gains: lines(
    { level: whole(1, MAX_LEVEL), name: SHORT, text: { type: 'string', maxLength: MAX_GAIN } },
    MAX_GAINS,
  ),
});
const SPELL_CHOICE = object({
  name: NAME,
  level: whole(0, SPELL_LEVELS),
  effect: SHORT,
  range: SHORT,
  duration: SHORT,
  description: TEXT,
  roles: { type: 'array', maxItems: MAX_KIT, uniqueItems: true, items: SHORT },
});

/** A magic item that the reader invents. */
const ITEM_CHOICE = object({
  name: NAME,
  kind: { enum: MAGIC_KIND_NAMES },
  rarity: { enum: [...RARITIES, null] },
  price: maybe(MAX_PRICE),
  about: ABOUT,
  hides: SHORT_SECRET,
  attunement: YES_NO,
  once: YES_NO,
});

const FOUND: Shape = { name: SHORT_NAME, hides: SHORT_SECRET };
const MAYBE_TRUTH = { anyOf: [{ type: 'null' }, TRUTH] };
const SHOP: Shape = {
  name: NAME,
  keeperId: NO_UUID,
  wares: lines(
    {
      ...FOUND,
      id: UUID,
      truth: MAYBE_TRUTH,
      price: maybe(MAX_PRICE),
      quantity: maybe(MAX_QUANTITY),
    },
    MAX_WARES,
  ),
};
/** What is bought or sold: how many, and the price of one. */
const DEAL: Shape = {
  quantity: whole(1, MAX_QUANTITY),
  price: whole(0, MAX_PRICE),
  common: YES_NO,
};

export const NEW = {
  choice: {
    anyOf: [
      object({ kind: { enum: CHOICE_KINDS }, content: CHOICE }),
      object({ kind: { const: 'spell' }, content: SPELL_CHOICE }),
      object({ kind: { const: 'item' }, content: ITEM_CHOICE }),
    ],
  },
  loot: object(
    { ...FOUND, chapterId: NO_UUID, quantity: whole(1, MAX_QUANTITY) },
    { truth: MAYBE_TRUTH },
  ),
  shop: object(SHOP),
  purchase: object({ ...DEAL, wareId: UUID, heroId: UUID }),
  sale: object({
    ...DEAL,
    heroId: NO_UUID,
    lootId: NO_UUID,
    at: whole(0, MAX_LINES),
    name: SHORT,
  }),
  note: object({
    day: { type: 'string', minLength: 1, maxLength: 40, pattern: '^[^\\n]+$' },
    text: { type: 'string', maxLength: MAX_NOTE, pattern: '\\S' },
  }),
  clue: object({ text: CLUE }),
  handout: object({ name: NAME, text: LETTER, imageId: NO_UUID }),
  campaign: object({ ...CAMPAIGN, imageId: { type: 'null' }, useImage: { const: false } }),
  map: object(
    { name: NAME, place: { enum: MAP_PLACE_NAMES }, ...BOARD },
    { pictureId: NO_UUID, fog: FOG },
  ),
  /** A picture in pieces; the rules say whether there is one per cell (`isPicture`). */
  picture: object({
    name: NAME,
    place: { enum: MAP_PLACE_NAMES },
    width: whole(MIN_SIDE, MAX_SIDE),
    height: whole(MIN_SIDE, MAX_SIDE),
    pieces: {
      type: 'array',
      maxItems: MAX_SIDE * MAX_SIDE,
      items: {
        type: 'string',
        maxLength: Math.ceil(MAX_PIECE / 3) * 4,
        pattern: '^[A-Za-z0-9+/]+={0,2}$',
      },
    },
  }),
  creature: object({
    side: { enum: SIDES },
    name: NAME,
    figure: { enum: FIGURES },
    imageId: NO_UUID,
    sheet: SHEET,
  }),
  chapters: object({
    chapters: {
      type: 'array',
      minItems: 1,
      maxItems: MAX_IMPORT,
      items: object({ id: UUID, ...CHAPTER }),
    },
  }),
};

export const CHANGED = {
  campaign: object({ ...VERSION, ...CAMPAIGN }),
  chapter: object({ ...VERSION, ...CHAPTER }),
  creature: object({
    ...VERSION,
    name: NAME,
    player: SHORT,
    figure: { enum: FIGURES },
    color: { enum: COLORS },
    imageId: NO_UUID,
    pdfId: NO_UUID,
    sheet: SHEET,
  }),
  loot: object(FOUND),
  revealed: object({ revealed: YES_NO }),
  shop: object({ ...VERSION, ...SHOP }),
  hidden: object({
    hidden: { type: 'array', uniqueItems: true, items: { anyOf: [{ enum: HIDEABLE }, UUID] } },
  }),
  lootCount: object({ quantity: whole(0, MAX_QUANTITY) }),
  carrier: object({ heroId: UUID, quantity: whole(1, MAX_QUANTITY) }),
  purse: object({ coins: object(each(COINS, whole(-MAX_COINS, MAX_COINS))) }),
  names: object({
    lists: { type: 'array', uniqueItems: true, items: { enum: NAME_LISTS } },
    own: { type: 'array', maxItems: MAX_OWN_NAMES, items: NAME },
  }),
  stateText: object({ name: NAME, text: { type: 'string', maxLength: MAX_EFFECT } }),
  clue: object({ found: YES_NO, foundIn: NO_UUID }),
  handout: object({ name: NAME, text: LETTER }),
  showing: { anyOf: [object({ handoutId: UUID }), object({ shopId: UUID })] },
  mapName: object({ name: NAME }),
  table: object({ mapId: UUID, hidden: YES_NO }),
  mapState: object({
    ...VERSION,
    ...SETTING,
    fight: { anyOf: [{ type: 'null' }, FIGHT] },
    fog: FOG,
    heroes: lines(VITALS),
  }),
  rest: object({
    heroes: lines({ ...VITALS, hitDiceLeft: maybe(NUMBERS.hitDiceLeft[1]) }),
  }),
};
