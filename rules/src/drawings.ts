import { plain } from './choices.ts';
import type { ItemKind, Truth } from './truth.ts';

/** The words that tell what an object looks like, in both languages. The first ones found decide. */
const WORDS: readonly (readonly [RegExp, ItemKind])[] = [
  [/\b(potion|elixir|philt|antidot|antitox|flask|fiole|vial|flacon|huile|oil)/u, 'potion'],
  [/\b(parchemin|scroll|lettre|letter|carte|map)\b/u, 'scroll'],
  [/\b(anneau|bague|chevaliere|ring|signet)\b/u, 'ring'],
  [/\b(baguette|wand)\b/u, 'wand'],
  [/\b(sceptre|scepter|rod)\b/u, 'rod'],
  [/\b(baton|staff)\b/u, 'staff'],
  [/\b(armure|armor|armour|cotte|cuirasse|breastplate|mail|bouclier|shield|heaume)\b/u, 'armor'],
  [
    /(epee|sword|\b(dague|poignard|dagger|couteau|knife|sabre|rapiere|rapier|hache|hachette|\w*axe|arcs?|\w*bow|arbalete|fleches?|arrows?|carreaux?|bolts?|masse|mace|marteau|\w*hammer|lance|spear|javelin\w*|javelot|gourdin|club|fouet|whip|trident|fusil|rifle|pistolet|pistol|revolver)\b)/u,
    'weapon',
  ],
];

/** Chooses the drawing of an object: what the application knows of it, or what its name says. */
export function drawingOf({
  name,
  truth,
}: {
  readonly name: string;
  readonly truth?: Truth | null;
}): ItemKind {
  if (truth) return truth.kind;
  const words = plain(name);
  return WORDS.find(([pattern]) => pattern.test(words))?.[1] ?? 'plain';
}
