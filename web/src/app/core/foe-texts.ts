import type { Rank } from '@rules/difficulty';
import type { Ability } from '@rules/sheet';
import { several as severalEn } from './english';
import { common, one, several as severalFr, the } from './french';

/** How hard a fight is, in the middle of a sentence. */
const WORDS_EN: Readonly<Record<Rank, string>> = {
  easy: 'easy',
  moderate: 'moderate',
  hard: 'hard',
  beyond: 'more than hard',
};
const WORDS_FR: Readonly<Record<Rank, string>> = {
  easy: 'facile',
  moderate: 'moyen',
  hard: 'difficile',
  beyond: 'plus que difficile',
};

/** Writes how many enemies there are: “3 Wreckers”, or the name alone for one of them. */
function manyEn(count: number, name: string): string {
  if (count === 1) return name;
  return `${count} ${severalEn(name) ?? `× ${name}`}`;
}

/** Writes how many enemies there are: « 3 naufrageurs », or the name alone for one of them. */
function manyFr(count: number, name: string): string {
  if (count === 1) return name;
  return `${count} ${severalFr(name) ?? `× ${name}`}`;
}

/** Joins a few names; past three, the others are only counted. */
function listOf(names: readonly string[], and: string, others: (count: number) => string): string {
  const said = names.length > 3 ? [...names.slice(0, 2), others(names.length - 2)] : names;
  return [said.slice(0, -1).join(', '), ...said.slice(-1)].filter(Boolean).join(` ${and} `);
}

/** The enemies: their sheet, the page that adds one, and how hard a fight will be. */
export const FOE_EN = {
  sameName: 'The real name, if empty',
  copyOf: (name: string) => `${name}, copy`,
  on: (count: number, map: string) => `${count} on the map “${map}”`,
  nowhere: 'On no map yet',
  kind: 'Kind',
  secret: 'Your secret note',
  abilities: 'What it can do',
  copy: 'Copy this enemy',
  remove: 'Delete this enemy',
  confirmRemove:
    'Put this enemy in the trash, with its sheet and its pawns? You can take it back for 30 days.',
  source: 'Where the ready-made enemies come from',

  // The page that adds an enemy
  forMap: (map: string) => `For the map “${map}”`,
  forCampaign: (campaign: string) => `For “${campaign}”`,
  backToPeople: 'Back to the characters',
  from: 'Where this enemy comes from',
  tabs: {
    ready: { title: 'Ready to play', about: '330 monsters' },
    copy: { title: 'To copy', about: 'One of my enemies' },
    invent: { title: 'To invent', about: 'A blank sheet' },
  },
  search: (count: number) => `Search the ${count} monsters`,
  searchMine: 'Search my enemies',
  kinds: 'Kind',
  allKinds: 'All',
  allPowers: 'All',
  upTo: (power: string) => `Up to ${power}`,
  found: (count: number, all: number) => `${count} of ${all} monsters`,
  foundMine: (count: number) => (count === 1 ? '1 enemy' : `${count} enemies`),
  none: 'No monster has this name.',
  noneMine: 'No enemy to copy yet.',
  noneNamed: 'No enemy has this name.',
  /** How many names the filters leave out. */
  more: (count: number) => `${count} more outside these filters`,
  showMore: 'See them',
  inventIt: (name: string) => (name ? `Invent “${name}”` : 'Invent an enemy'),
  size: (size: string, orSmall: boolean) => `${size.toLowerCase()}${orSmall ? ' or small' : ''}`,
  alone: (rank: Rank, _isFeminine: boolean) => `Alone against your group: ${WORDS_EN[rank]}.`,
  shortAbilities: {
    str: 'Strength',
    dex: 'Dexterity',
    con: 'Constit.',
    int: 'Intellig.',
    wis: 'Wisdom',
    cha: 'Charisma',
  } satisfies Record<Ability, string>,
  attacks: 'Attacks',
  fullText: 'The whole text',
  power: 'Power',
  powerOf: (power: string) => `power ${power}`,
  xp: (points: number) => `${points.toLocaleString('en')} XP`,
  yourFight: 'Your fight',
  yourCampaign: 'Your campaign',
  sheetReady: 'Its sheet is filled in. You will place it on a map whenever you want.',
  /** Who faces whom. An enemy of the rules is counted like any word: “1 Ogre”. */
  against: (group: string, foes: readonly { count: number; name: string; isKnown: boolean }[]) =>
    foes.length
      ? `${group}, facing ${listOf(
          foes.map(({ count, name, isKnown }) =>
            isKnown && count === 1 ? `1 ${name}` : manyEn(count, name),
          ),
          'and',
          (count) => `${count} other kinds of enemies`,
        )}.`
      : `${group}. No enemy on the map yet.`,
  group: (count: number, low: number, high: number) =>
    `${count} player${count === 1 ? '' : 's'} of ${low === high ? `level ${low}` : `levels ${low} to ${high}`}`,
  withIt: (count: number, _isFeminine: boolean, rank: Rank) =>
    rank === 'beyond' ? 'More than hard' : `With ${count === 1 ? 'it' : 'them'}: ${WORDS_EN[rank]}`,
  /** What the fight becomes with the enemies in hand, in the little room there is above the button. */
  becomes: (rank: Rank) => (rank === 'beyond' ? 'More than hard' : `It will be ${WORDS_EN[rank]}`),
  place: (count: number, name: string, _isFeminine: boolean) =>
    count === 1
      ? `Place the ${name} on the map`
      : `Place the ${count} ${severalEn(name) ?? 'pawns'} on the map`,
  copyAndPlace: (count: number) =>
    count === 1 ? 'Copy and place on the map' : `Copy and place ${count} on the map`,
  join: (name: string, _isFeminine: boolean) => `Add the ${name} to the campaign`,
  copyHere: 'Copy into the campaign',
  name: 'Its name',
  figure: 'Its figure',
  powerIfWanted: 'Its power, if you want',
  noPower: 'Not now',
  powerWorth: (power: string, xp: string) => `${power}, which is ${xp}`,
  powerHelp: 'It tells how hard the fight will be.',
  /** What the official monsters of a power have. */
  powerHp: (power: string, least: number, most: number) =>
    least === most
      ? `The official monster of power ${power} has ${least} hit points.`
      : `The official monsters of power ${power} have ${least} to ${most} hit points.`,
  addAndPlace: 'Add and place on the map',
  addHere: 'Add to the campaign',
  fillLater: 'You will fill in its sheet whenever you want.',

  // How hard the fight will be
  ranks: {
    easy: 'Easy fight',
    moderate: 'Moderate fight',
    hard: 'Hard fight',
    beyond: 'More than hard',
  } satisfies Record<Rank, string>,
  words: WORDS_EN,
  says: {
    easy: 'A scare or two, but everyone should make it.',
    moderate: 'It can go wrong, and a player can fall.',
    hard: 'A player can die. They will have to play well.',
    beyond: 'Beyond what the rules advise.',
  } satisfies Record<Rank, string>,
  unknownRank: 'Unknown difficulty',
  why: 'Why?',
  limit: (points: number) => `up to ${points.toLocaleString('en')}`,
  /** The enemies without a power. */
  notCounted: (foes: readonly { count: number; name: string }[]) => {
    const all = foes.reduce((sum, { count }) => sum + count, 0);
    if (foes.length > 1) return `${all} enemies do not count yet.`;
    const many = severalEn(foes[0]!.name);
    if (all === 1) return `${foes[0]!.name} does not count yet.`;
    return many ? `The ${all} ${many} do not count yet.` : `${all} enemies do not count yet.`;
  },
  noLevel: (names: readonly string[]) =>
    `Without a level, ${listOf(names, 'and', (count) => `${count} others`)} ${names.length === 1 ? 'does' : 'do'} not count.`,
  nobody: 'No player has a level: nothing tells how hard the fight will be.',
  strong: (power: string) => `Power ${power}: a single blow can bring a player down.`,
  strongTitle: (power: string, level: number) => `Power ${power}, group of level ${level}.`,
  strongHelp: 'A single blow can bring a player down. It is up to you.',
  crowd: 'So many enemies make the turns long, and can overwhelm the group.',
  yourGroup: 'Your group',
  budget: (group: string, xp: string) =>
    `${group}: they can face up to ${xp} for a moderate fight.`,
  wholeGroup: 'No player is on the map: the whole campaign counts.',
  placedFoes: 'The enemies placed',
  many: manyEn,
  each: (count: number, xp: string) => `${count} × ${xp}`,
  without: (count: number): string => (count === 1 ? 'does not count yet' : 'do not count yet'),
  whichPower: (count: number): string => (count === 1 ? 'Its power?' : 'Their power?'),
  total: 'In all',
  ignored:
    'XP are the experience points of the 2024 rules. Wounds, spells already cast, the ground and the traps do not count.',
  wounded: (name: string, hp: number, maxHp: number) =>
    `${name} only has ${hp} HP out of ${maxHp}.`,
  backToPawns: 'Back to the pawns',

  // The power, on the sheet of an enemy
  toChoose: 'To choose',
  erasePower: 'No power for now',
  compare: 'Choose by comparing its hit points.',
  /** Names a monster of the rules that has the same hit points. */
  alike: (hp: number, name: string, _isFeminine: boolean, power: string) =>
    `It has ${hp}, like ${/^[aeiou]/iu.test(name) ? 'an' : 'a'} ${name} of the rules, of power ${power}.`,
  nearest: (hp: number, power: string) => `It has ${hp}: power ${power} is the closest.`,
  hpUnknown: 'Its hit points are not written yet.',
  hpRange: (least: number, most: number) =>
    least === most ? `${least} HP` : `${least} to ${most} HP`,
  noMonster: 'no official monster',
  powerSource: 'The numbers come from the 330 official monsters. The list goes up to 30.',
  /** Offers the power of the monster of the rules that has the same name. */
  sameAs: (power: string, name: string, _isFeminine: boolean) =>
    `Put ${power}, like the ${name} of the rules`,
};

export const FOE_FR: typeof FOE_EN = {
  sameName: 'Le vrai nom, si c’est vide',
  copyOf: (name) => `${name}, copie`,
  on: (count, map) => `${count} sur la carte « ${map} »`,
  nowhere: 'Sur aucune carte pour l’instant',
  kind: 'Genre',
  secret: 'Ta note secrète',
  abilities: 'Ce qu’il sait faire',
  copy: 'Copier cet ennemi',
  remove: 'Supprimer cet ennemi',
  confirmRemove:
    'Mettre cet ennemi à la corbeille, avec sa fiche et ses pions ? Tu peux le reprendre pendant 30 jours.',
  source: 'D’où viennent les ennemis prêts',

  forMap: (map) => `Pour la carte « ${map} »`,
  forCampaign: (campaign) => `Pour « ${campaign} »`,
  backToPeople: 'Revenir aux personnages',
  from: 'D’où vient cet ennemi',
  tabs: {
    ready: { title: 'Prêts à jouer', about: '330 monstres' },
    copy: { title: 'À copier', about: 'Un de mes ennemis' },
    invent: { title: 'À inventer', about: 'Une fiche vide' },
  },
  search: (count) => `Cherche parmi les ${count} monstres`,
  searchMine: 'Cherche parmi mes ennemis',
  kinds: 'Genre',
  allKinds: 'Tous',
  allPowers: 'Toutes',
  upTo: (power) => `Jusqu’à ${power}`,
  found: (count, all) => `${count} monstre${count > 1 ? 's' : ''} sur ${all}`,
  foundMine: (count) => `${count} ennemi${count > 1 ? 's' : ''}`,
  none: 'Aucun monstre ne porte ce nom.',
  noneMine: 'Aucun ennemi à copier pour l’instant.',
  noneNamed: 'Aucun ennemi ne porte ce nom.',
  more: (count) => `${count} de plus hors de ces filtres`,
  showMore: 'Les voir',
  inventIt: (name) => (name ? `Inventer « ${name} »` : 'Inventer un ennemi'),
  size: (size, orSmall) => `taille ${size.toLowerCase()}${orSmall ? ' ou petite' : ''}`,
  alone: (rank, isFeminine) =>
    `${isFeminine ? 'Seule' : 'Seul'} contre ton groupe : ${WORDS_FR[rank]}.`,
  shortAbilities: {
    str: 'Force',
    dex: 'Dextérité',
    con: 'Constit.',
    int: 'Intellig.',
    wis: 'Sagesse',
    cha: 'Charisme',
  },
  attacks: 'Attaques',
  fullText: 'Le texte complet, en anglais',
  power: 'Puissance',
  powerOf: (power) => `puissance ${power}`,
  xp: (points) => `${points.toLocaleString('fr')} PX`,
  yourFight: 'Ton combat',
  yourCampaign: 'Ta campagne',
  sheetReady: 'Sa fiche est déjà remplie. Tu le poseras sur une carte quand tu veux.',
  against: (group, foes) =>
    foes.length
      ? `${group}, face à ${listOf(
          foes.map(({ count, name, isKnown }) =>
            isKnown && count === 1 ? `1 ${common(name)}` : manyFr(count, name),
          ),
          'et',
          (count) => `${count} autres sortes d’ennemis`,
        )}.`
      : `${group}. Aucun ennemi sur la carte pour l’instant.`,
  group: (count, low, high) =>
    `${count} joueur${count > 1 ? 's' : ''} de niveau ${low === high ? low : `${low} à ${high}`}`,
  withIt: (count, isFeminine, rank) => {
    if (rank === 'beyond') return 'Plus que difficile';
    const who = count === 1 ? ['lui', 'elle'] : ['eux', 'elles'];
    return `Avec ${who[isFeminine ? 1 : 0]} : ${WORDS_FR[rank]}`;
  },
  becomes: (rank) => (rank === 'beyond' ? 'Plus que difficile' : `Ce sera ${WORDS_FR[rank]}`),
  place: (count, name, isFeminine) =>
    count === 1
      ? `Poser ${the(name, isFeminine)} sur la carte`
      : `Poser les ${count} ${severalFr(name) ?? 'pions'} sur la carte`,
  copyAndPlace: (count) =>
    count === 1 ? 'Copier et poser sur la carte' : `Copier et en poser ${count} sur la carte`,
  join: (name, isFeminine) => `Ajouter ${the(name, isFeminine)} à la campagne`,
  copyHere: 'Copier dans la campagne',
  name: 'Son nom',
  figure: 'Sa silhouette',
  powerIfWanted: 'Sa puissance, si tu veux',
  noPower: 'Pas maintenant',
  powerWorth: (power, xp) => `${power}, soit ${xp}`,
  powerHelp: 'Elle sert à doser le combat.',
  powerHp: (power, least, most) =>
    least === most
      ? `Le monstre officiel de puissance ${power} a ${least} points de vie.`
      : `Les monstres officiels de puissance ${power} ont de ${least} à ${most} points de vie.`,
  addAndPlace: 'Ajouter et poser sur la carte',
  addHere: 'Ajouter à la campagne',
  fillLater: 'Tu rempliras sa fiche quand tu veux.',

  ranks: {
    easy: 'Combat facile',
    moderate: 'Combat moyen',
    hard: 'Combat difficile',
    beyond: 'Plus que difficile',
  },
  words: WORDS_FR,
  says: {
    easy: 'Une frayeur ou deux, mais tout le monde devrait s’en sortir.',
    moderate: 'Ça peut mal tourner, et un joueur peut tomber.',
    hard: 'Un joueur peut mourir. Il faudra bien jouer.',
    beyond: 'Au-delà de ce que les règles conseillent.',
  },
  unknownRank: 'Difficulté inconnue',
  why: 'Pourquoi ?',
  limit: (points) => `jusqu’à ${points.toLocaleString('fr')}`,
  notCounted: (foes) => {
    const all = foes.reduce((sum, { count }) => sum + count, 0);
    if (foes.length > 1) return `${all} ennemis ne comptent pas encore.`;
    const many = severalFr(foes[0]!.name);
    if (all === 1) return `${foes[0]!.name} ne compte pas encore.`;
    return many
      ? `Les ${all} ${many} ne comptent pas encore.`
      : `${all} ennemis ne comptent pas encore.`;
  },
  noLevel: (names) =>
    `Sans niveau, ${listOf(names, 'et', (count) => `${count} autres`)} ne compte${names.length === 1 ? '' : 'nt'} pas.`,
  nobody: 'Aucun joueur n’a de niveau : rien ne dit si le combat sera difficile.',
  strong: (power) => `Puissance ${power} : d’un seul coup, il peut mettre un joueur à terre.`,
  strongTitle: (power, level) => `Puissance ${power}, groupe de niveau ${level}.`,
  strongHelp: 'D’un seul coup, il peut mettre un joueur à terre. C’est toi qui décides.',
  crowd: 'Avec autant d’ennemis, les tours seront longs, et le groupe risque d’être débordé.',
  yourGroup: 'Ton groupe',
  budget: (group, xp) => `${group} : il peut affronter jusqu’à ${xp} pour un combat moyen.`,
  wholeGroup: 'Aucun joueur n’est sur la carte : toute la campagne compte.',
  placedFoes: 'Les ennemis posés',
  many: manyFr,
  each: (count, xp) => `${count} × ${xp}`,
  without: (count) => (count === 1 ? 'ne compte pas encore' : 'ne comptent pas encore'),
  whichPower: (count) => (count === 1 ? 'Sa puissance ?' : 'Leur puissance ?'),
  total: 'En tout',
  ignored:
    'Les PX sont les points d’expérience des règles 2024. Les blessures, les sorts déjà lancés, le terrain et les pièges ne comptent pas.',
  wounded: (name, hp, maxHp) => `${name} n’a que ${hp} PV sur ${maxHp}.`,
  backToPawns: 'Revenir aux pions',

  toChoose: 'À choisir',
  erasePower: 'Pas de puissance pour l’instant',
  compare: 'Choisis en comparant ses points de vie.',
  alike: (hp, name, isFeminine, power) =>
    `Il en a ${hp}, comme ${one(name, isFeminine)} des règles, de puissance ${power}.`,
  nearest: (hp, power) => `Il en a ${hp} : la puissance ${power} est la plus proche.`,
  hpUnknown: 'Ses points de vie ne sont pas encore écrits.',
  hpRange: (least, most) => (least === most ? `${least} PV` : `${least} à ${most} PV`),
  noMonster: 'aucun monstre officiel',
  powerSource: 'Les nombres viennent des 330 monstres officiels. La liste va jusqu’à 30.',
  sameAs: (power, name, isFeminine) => `Mettre ${power}, comme ${the(name, isFeminine)} des règles`,
};
