import type { Both } from '../../rules/src/both.ts';
import type { Creature, NewCreature } from '../../rules/src/campaign.ts';
import { addNote } from '../../rules/src/cast.ts';
import { addSpell, fill, withLineage } from '../../rules/src/choices.ts';
import { addState, castSpell, nextTurn, sceneOf, startFight } from '../../rules/src/fight.ts';
import { gearOf } from '../../rules/src/gear.ts';
import { plainTruth } from '../../rules/src/magic.ts';
import { type MapState, NEW_PAWN, type Pawn } from '../../rules/src/map-state.ts';
import type { Ware } from '../../rules/src/market.ts';
import { monsterSheet } from '../../rules/src/monsters.ts';
import { readyChoices } from '../../rules/src/ready.ts';
import { readySpells } from '../../rules/src/ready-spells.ts';
import { EMPTY_SHEET, type Sheet, type SheetText } from '../../rules/src/sheet.ts';
import { wareOf } from '../../rules/src/stocks.ts';
import { EMPTY_CHAPTER, justAdded } from '../../rules/src/story.ts';
import type { Truth } from '../../rules/src/truth.ts';
import { CAMPAIGN_ID, FIRST_TURN, idOf } from './addresses.ts';
import { addCampaign } from './campaigns.ts';
import { type Data, type StoredChapter, type StoredCreature, noData } from './data.ts';
import { LIGHTHOUSE_FOES } from './lighthouse-foes.ts';
import { MAPS, type MapKey } from './lighthouse-maps.ts';
import {
  ANSWERS,
  CAMPAIGN,
  CHAPTERS,
  COUNTER,
  type ChapterKey,
  type ChapterWords,
  ENEMIES,
  type EnemyKey,
  FIGHT,
  HEROES,
  type HeroKey,
  type HeroWords,
  LOOT,
  MAP_NAMES,
  MARKS,
  PEOPLE,
  type PersonKey,
} from './lighthouse-story.ts';
import { fillPurse, giveLoot } from './treasure.ts';

type Language = 'en' | 'fr';
type CreatureKey = HeroKey | PersonKey | EnemyKey;

/** Gives the identifiers of a list of things. */
function idsOf<K extends string>(family: number, things: Readonly<Record<K, unknown>>) {
  const keys = Object.keys(things) as K[];
  return Object.fromEntries(keys.map((key, at) => [key, idOf(family, at + 1)])) as Record<
    K,
    string
  >;
}

export const MAP_IDS = idsOf(2, MAPS);
export const CHAPTER_IDS = idsOf(3, CHAPTERS);
export const CREATURE_IDS: Record<CreatureKey, string> = idsOf(4, {
  ...HEROES,
  ...PEOPLE,
  ...ENEMIES,
});
const LOOT_IDS = idsOf(5, LOOT);
export const SHOP_ID = idOf(10, 1);

/** Gives a day before today or after, where the visitor lives, as YYYY-MM-DD. */
function dayFrom(days: number): string {
  const then = new Date();
  then.setDate(then.getDate() + days);
  const parts = [then.getFullYear(), then.getMonth() + 1, then.getDate()];
  return parts.map((part) => `${part}`.padStart(2, '0')).join('-');
}

/** Writes a day the way the notes do. */
function written(day: string, language: Language): string {
  const options = { day: 'numeric', month: 'long', year: 'numeric' } as const;
  return new Intl.DateTimeFormat(language, options).format(new Date(`${day}T12:00:00`));
}

/** Builds « Le phare éteint », ready to be visited, in the language of the visitor. */
export function lighthouse(language: Language): Data {
  pawns = 0;
  const data = noData();
  /** Picks the text of the language. */
  const say = (text: Both) => text[language === 'en' ? 0 : 1];
  /** Writes the long texts of a sheet. */
  const sayAll = (texts: Partial<Record<SheetText, Both>>): Partial<Sheet> =>
    Object.fromEntries(Object.entries(texts).map(([part, text]) => [part, say(text)]));

  addCampaign(data, {
    name: say(CAMPAIGN.name),
    universe: say(CAMPAIGN.universe),
    world: 'sea',
    imageId: null,
    useImage: false,
    ready: true,
  });
  data.campaigns = data.campaigns.map((campaign) => ({ ...campaign, id: CAMPAIGN_ID }));

  const played = { quay: dayFrom(-14), wreck: dayFrom(-7) };
  const choices = readyChoices(language);
  const spells = readySpells(language);
  /** Makes a character of level 3 with the lists of the app, as a player would. */
  const heroSheet = (hero: HeroWords): Sheet => {
    const [species, role, subclass, background] = [
      hero.species,
      hero.role,
      hero.subclass,
      hero.background,
    ].map((id) => choices.find((choice) => choice.id === id)!);
    const start: Sheet = { ...EMPTY_SHEET, level: 3, xp: 900 };
    const lineage = species!.lineages?.options.find(({ key }) => key === hero.lineage);
    let sheet = fill(start, lineage ? withLineage(species!, lineage, 'int') : species!, choices);
    sheet = fill(sheet, role!, choices, {
      skills: hero.skills,
      scores: role!.scores,
      kit: true,
    });
    const best = [...background!.abilities].sort(
      (a, b) => (sheet.abilities[b] ?? 0) - (sheet.abilities[a] ?? 0),
    );
    const points = { [best[0]!]: 2, [best[1]!]: 1 };
    sheet = fill(sheet, background!, choices, { skills: background!.skills, kit: true, points });
    sheet = fill(sheet, subclass!, choices);
    for (const name of hero.spells)
      sheet = addSpell(
        sheet,
        spells.find((spell) => spell.names.includes(name))!,
      );
    const notes = addNote('', written(played.wreck, language), say(hero.note));
    return { ...sheet, ...sayAll(hero.texts), hp: sheet.maxHp, notes };
  };

  /** Adds someone to the campaign, with an identifier known in advance. */
  const add = (
    key: CreatureKey,
    creature: NewCreature & Partial<Pick<Creature, 'player' | 'color'>>,
  ) =>
    data.creatures.push({
      player: '',
      color: 'rust',
      ...creature,
      id: CREATURE_IDS[key],
      campaignId: CAMPAIGN_ID,
      version: 1,
      pdfId: null,
      deletedAt: null,
    } satisfies StoredCreature);
  const colors = { brann: 'rust', wren: 'moss', isolde: 'violet', oda: 'blue' } as const;
  for (const key of Object.keys(HEROES) as HeroKey[]) {
    const { name, player, figure } = HEROES[key];
    const sheet = heroSheet(HEROES[key]);
    add(key, { side: 'hero', name, player, figure, color: colors[key], imageId: null, sheet });
  }
  for (const key of Object.keys(PEOPLE) as PersonKey[]) {
    const { name, figure, role, texts } = PEOPLE[key];
    const sheet = { ...EMPTY_SHEET, role: say(role), ...sayAll(texts) };
    add(key, { side: 'other', name: say(name), figure, imageId: null, sheet });
  }
  for (const key of Object.keys(ENEMIES) as EnemyKey[]) {
    const { from, name, texts } = ENEMIES[key];
    const monster = LIGHTHOUSE_FOES[from];
    // The wreckers have no power: the gauge of the map shows what it says of an enemy without one.
    const power = key === 'wrecker' ? null : monster.power;
    const sheet = { ...monsterSheet(monster, language), ...sayAll(texts), power };
    add(key, { side: 'foe', name: say(name), figure: monster.figure, imageId: null, sheet });
  }

  const cast: Record<ChapterKey, readonly CreatureKey[]> = {
    quay: ['mabel', 'odo'],
    wreck: [],
    choice: ['anselm'],
    cave: ['ogre', 'wrecker', 'wenna'],
    lantern: ['odo', 'wrecker', 'anselm'],
    relit: ['wenna', 'anselm', 'mabel'],
    gone: ['anselm', 'mabel'],
  };
  const places: Partial<Record<ChapterKey, MapKey>> = {
    quay: 'quay',
    wreck: 'wreck',
    cave: 'cave',
    lantern: 'lantern',
  };
  const next: Partial<Record<ChapterKey, ChapterKey>> = {
    quay: 'wreck',
    wreck: 'choice',
    cave: 'relit',
    lantern: 'gone',
  };
  const dates: Partial<Record<ChapterKey, string>> = {
    ...played,
    choice: played.wreck,
    cave: dayFrom(0),
  };
  /** The clues that the players already have. */
  const found: Partial<Record<ChapterKey, readonly number[]>> = { quay: [0], wreck: [0, 1] };
  (Object.keys(CHAPTERS) as ChapterKey[]).forEach((key, rank) => {
    const { name, passages, summary, question, clues, letters }: ChapterWords = CHAPTERS[key];
    const after = next[key];
    const map = places[key];
    const day = dates[key];
    const chapter = justAdded({
      ...EMPTY_CHAPTER,
      id: CHAPTER_IDS[key],
      name: say(name),
      passages: passages.map(([title, text]) => ({ title: say(title), text: say(text) })),
      mapIds: map ? [MAP_IDS[map]] : [],
      creatureIds: cast[key].map((person) => CREATURE_IDS[person]),
      dates: day ? [day] : [],
      summary: summary ? say(summary) : '',
      question: question ? say(question) : '',
      choices: question
        ? ANSWERS.map(({ text, to }) => ({
            text: say(text),
            to: CHAPTER_IDS[to],
            taken: to === 'cave',
          }))
        : after
          ? [{ text: '', to: CHAPTER_IDS[after], taken: false }]
          : [],
      ending: !question && !after,
    });
    data.chapters.push({
      ...chapter,
      campaignId: CAMPAIGN_ID,
      deletedAt: null,
      clues: (clues ?? []).map((text, at) => ({
        id: idOf(6, rank * 10 + at + 1),
        text: say(text),
        found: !!found[key]?.includes(at),
        foundIn: found[key]?.includes(at) ? CHAPTER_IDS[key] : null,
      })),
      handouts: (letters ?? []).map((letter, at) => ({
        id: idOf(7, rank * 10 + at + 1),
        name: say(letter.name),
        text: say(letter.text),
        imageId: null,
      })),
    } satisfies StoredChapter);
  });

  for (const key of Object.keys(LOOT) as (keyof typeof LOOT)[]) {
    const { name, hides, from, quantity } = LOOT[key];
    data.loot.push({
      id: LOOT_IDS[key],
      campaignId: CAMPAIGN_ID,
      name: say(name),
      hides: say(hides),
      chapterId: CHAPTER_IDS[from],
      heroId: null,
      quantity,
      truth: null,
      line: null,
    });
  }
  data.shops.push({
    id: SHOP_ID,
    campaignId: CAMPAIGN_ID,
    version: 1,
    deletedAt: null,
    name: say(COUNTER.name),
    keeperId: CREATURE_IDS.mabel,
    wares: onCounter(language, say),
  });
  giveLoot(data, LOOT_IDS.ring, CREATURE_IDS.wren, 1);
  fillPurse(data, CAMPAIGN_ID, { pp: 0, gp: 64, ep: 0, sp: 30, cp: 0 });

  for (const key of Object.keys(MAPS) as MapKey[])
    data.maps.push({
      ...MAPS[key],
      id: MAP_IDS[key],
      campaignId: CAMPAIGN_ID,
      name: say(MAP_NAMES[key]),
      version: 1,
      deletedAt: null,
      picture: null,
      ...settingOf(key, say),
    });
  beginFight(data, spells.find((spell) => spell.names.includes(FIGHT.spell))!.name, say);
  return data;
}

/** Lists what Mabel sells, at the prices of the rules. */
function onCounter(language: Language, say: (text: Both) => string): Ware[] {
  const { wares, rare, compass } = COUNTER;
  const plain = [...wares, rare].map((key, at) =>
    wareOf(idOf(11, at + 1), plainTruth(gearOf(key), language), {
      quantity: key === rare ? 1 : null,
    }),
  );
  const truth: Truth = {
    ...{ kind: 'wondrous', magic: true, name: say(compass.name), seen: say(compass.seen) },
    ...{ revealed: false, about: say(compass.about), attunement: false, weight: null },
    price: 3000,
  };
  return [...plain, wareOf(idOf(11, 9), truth, { hides: say(compass.hides), quantity: 1 })];
}

let pawns = 0;
/** Puts someone on a map. */
function stand(key: CreatureKey, x: number, y: number, part: Partial<Pawn> = {}): Pawn {
  pawns += 1;
  return {
    ...NEW_PAWN,
    id: idOf(8, pawns),
    creatureId: CREATURE_IDS[key],
    number: 1,
    x,
    y,
    ...part,
  };
}

/** Prepares who stands on a map, and what the game master alone sees there. */
function settingOf(map: MapKey, say: (text: Both) => string): Omit<MapState, 'ground' | 'things'> {
  const heroes = Object.keys(HEROES) as HeroKey[];
  /** Leaves a mark on a map. */
  const mark = (at: number, kind: 'trap' | 'note', x: number, y: number, text: Both) => ({
    ...{ id: idOf(9, at), kind, x, y },
    text: say(text),
    shown: false,
  });
  if (map === 'quay')
    return {
      pawns: [
        ...heroes.map((hero, at) => stand(hero, 7 + (at % 2), 5 + Math.floor(at / 2))),
        stand('mabel', 11, 5),
        stand('odo', 17, 7),
      ],
      marks: [],
      fight: null,
      fog: null,
    };
  if (map === 'cave')
    return {
      pawns: [
        stand('brann', FIRST_TURN.from.x, FIRST_TURN.from.y),
        stand('wren', 8, 4),
        stand('isolde', 4, 4),
        stand('oda', 6, 7),
        stand('ogre', 10, 6, { size: 2 }),
        stand('wrecker', 15, 4),
        stand('wrecker', 17, 7, { number: 2 }),
        stand('wrecker', 14, 11, { number: 3, hidden: true }),
      ],
      marks: [
        mark(1, 'trap', 12, 9, MARKS.net),
        mark(2, 'note', 19, 12, MARKS.cell),
        mark(3, 'note', 15, 3, MARKS.winch),
      ],
      fight: null,
      fog: null,
    };
  if (map === 'lantern')
    return {
      pawns: [
        stand('anselm', 6, 6),
        stand('odo', 10, 4),
        stand('wrecker', 10, 3),
        stand('wrecker', 11, 7, { number: 2 }),
      ],
      marks: [],
      fight: null,
      fog: null,
    };
  return { pawns: [], marks: [], fight: null, fog: null };
}

/** Plays the first round of the fight in the cave, so that the visitor arrives in the middle of it, on Brann's turn. */
function beginFight(data: Data, spell: string, say: (text: Both) => string): void {
  const map = data.maps.find(({ id }) => id === MAP_IDS.cave)!;
  const cast = data.creatures.map((creature) => ({ ...creature, pdfName: null }));
  /** Finds a pawn from who it is. */
  const pawnOf = (key: CreatureKey, number = 1) =>
    map.pawns.find((one) => one.creatureId === CREATURE_IDS[key] && one.number === number)!.id;
  const rolls = {
    [pawnOf('wren')]: 21,
    [pawnOf('brann')]: 17,
    [pawnOf('ogre')]: 12,
    [pawnOf('isolde')]: 11,
    [pawnOf('wrecker')]: 9,
    [pawnOf('wrecker', 2)]: 9,
    [pawnOf('oda')]: 6,
  };
  let scene = startFight(sceneOf(map, cast), cast, rolls);
  scene = addState(scene, pawnOf('wrecker'), { name: say(FIGHT.prone), rounds: null });
  scene = castSpell(scene, pawnOf('oda'), spell);
  for (let turn = 0; turn < 8; turn += 1) scene = nextTurn(scene).state;
  /** What each one has lost since the beginning. */
  const lost: Partial<Record<CreatureKey, number>> = { brann: 9, isolde: 6 };
  for (const creature of data.creatures) {
    const wound =
      lost[
        (Object.keys(CREATURE_IDS) as CreatureKey[]).find(
          (key) => CREATURE_IDS[key] === creature.id,
        )!
      ];
    if (wound) creature.sheet = { ...creature.sheet, hp: creature.sheet.hp! - wound };
  }
  const oda = data.creatures.find(({ id }) => id === CREATURE_IDS.oda)!;
  oda.sheet = {
    ...oda.sheet,
    slots: oda.sheet.slots.map((slot, at) => (at === 0 ? { ...slot, used: 1 } : slot)),
  };
  const wounded: Readonly<Record<string, number>> = {
    [pawnOf('ogre')]: FIRST_TURN.foeHp,
    [pawnOf('wrecker')]: 5,
  };
  map.pawns = scene.pawns.map((pawn) => ({ ...pawn, hp: wounded[pawn.id] ?? pawn.hp }));
  map.fight = scene.fight;
}
