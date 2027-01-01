import type { Creature } from '@rules/campaign';
import { type MonsterKind, type ReadyMonster, monsterNamed, monsterSheet } from '@rules/monsters';
import type { Sheet } from '@rules/sheet';
import type { Look } from '../../shared/pawn';

/** What a new enemy can be copied from: a monster of the rules, or an enemy of the reader. */
export interface Model {
  readonly id: string;
  readonly name: string;
  /** Its name in the other language, which the search finds too. */
  readonly otherName: string;
  readonly isFeminine: boolean;
  readonly look: Look;
  readonly sheet: Sheet;
  /** A monster of the rules only. */
  readonly kind: MonsterKind | null;
  readonly orSmall: boolean;
  /** The official text of the rules, in English. */
  readonly text: string;
  /** The campaign of an enemy of the reader. */
  readonly from: string;
}

/** Prepares the monsters of the rules, in the order of the reader's alphabet. */
export function readyModels(
  monsters: readonly ReadyMonster[],
  language: 'en' | 'fr',
): readonly Model[] {
  const [at, other] = language === 'en' ? ([0, 1] as const) : ([1, 0] as const);
  return monsters
    .map((monster) => ({
      id: monster.name[0],
      name: monster.name[at],
      otherName: monster.name[other],
      isFeminine: !!monster.feminine,
      look: { side: 'foe', figure: monster.figure, color: 'rust', imageId: null } as const,
      sheet: monsterSheet(monster, language),
      kind: monster.kind,
      orSmall: !!monster.orSmall,
      text: monster.text,
      from: '',
    }))
    .sort((a, b) => a.name.localeCompare(b.name, language));
}

/** Prepares the enemies of a campaign of the reader. */
export function ownModels(
  { name: from, creatures }: { readonly name: string; readonly creatures: readonly Creature[] },
  language: 'en' | 'fr',
  monsters: readonly ReadyMonster[],
): readonly Model[] {
  return creatures
    .filter(({ side }) => side === 'foe')
    .map((foe) => ({
      id: foe.id,
      name: foe.name,
      otherName: '',
      isFeminine: !!monsterNamed(monsters, foe.name)?.feminine, // all that is known of its gender
      look: foe,
      sheet: foe.sheet,
      kind: null,
      orSmall: false,
      text: '',
      from,
    }))
    .sort((a, b) => a.name.localeCompare(b.name, language));
}
