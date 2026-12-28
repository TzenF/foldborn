import type { Figure } from './campaign.ts';
import { ABILITIES, type Attack, EMPTY_SHEET, type Sheet } from './sheet.ts';

/** A text in both languages of the interface. */
export type Both = readonly [en: string, fr: string];

interface Foe {
  readonly name: Both;
  readonly figure: Figure;
  readonly species: Both;
  readonly size: 'small' | 'medium' | 'large';
  /** In the order of a sheet: strength, dexterity, constitution, intelligence, wisdom, charisma. */
  readonly scores: readonly [number, number, number, number, number, number];
  readonly armor: number;
  readonly hp: number;
  readonly hitDice: string;
  /** In feet and in metres. */
  readonly speed: Both;
  readonly resistances?: Both;
  readonly features?: Both;
  readonly attacks: readonly {
    readonly name: Both;
    readonly bonus?: string;
    readonly damage: Both;
    readonly range: Both;
    readonly note?: Both;
  }[];
  /** The numbers that the abilities alone do not give. */
  readonly corrected?: Sheet['corrected'];
}

const SIZES = {
  small: ['Small', 'Petite'],
  medium: ['Medium', 'Moyenne'],
  large: ['Large', 'Grande'],
} as const satisfies Record<Foe['size'], Both>;
const CLOSE: Both = ['5 ft.', '1,50 m'];
const BOW: Both = ['80 to 320 ft.', '24 à 96 m'];
const TWICE = {
  bites: ['It bites twice per turn.', 'Elle mord deux fois par tour.'],
  rends: ['It rends twice per turn.', 'Il lacère deux fois par tour.'],
  slams: ['It strikes twice per turn.', 'Elle frappe deux fois par tour.'],
} as const satisfies Record<string, Both>;

/** Enemies ready to be copied. Their numbers come from the System Reference Document 5.2.1 (CC-BY-4.0). */
export const FOES = {
  skeleton: {
    name: ['Skeleton', 'Squelette'],
    figure: 'skeleton',
    species: ['Undead', 'Mort-vivant'],
    size: 'medium',
    scores: [10, 16, 15, 6, 8, 5],
    armor: 14,
    hp: 13,
    hitDice: '2d8 + 4',
    speed: ['30 ft.', '9 m'],
    resistances: [
      'Vulnerable to bludgeoning; immune to poison and exhaustion',
      'Vulnérable aux coups contondants ; immunisé contre le poison et l’épuisement',
    ],
    attacks: [
      {
        name: ['Shortsword', 'Épée courte'],
        bonus: '+5',
        damage: ['1d6 + 3 piercing', '1d6 + 3 perforants'],
        range: CLOSE,
      },
      {
        name: ['Shortbow', 'Arc court'],
        bonus: '+5',
        damage: ['1d6 + 3 piercing', '1d6 + 3 perforants'],
        range: BOW,
      },
    ],
  },
  zombie: {
    name: ['Zombie', 'Zombi'],
    figure: 'ghoul',
    species: ['Undead', 'Mort-vivant'],
    size: 'medium',
    scores: [13, 6, 16, 3, 6, 5],
    armor: 8,
    hp: 15,
    hitDice: '2d8 + 6',
    speed: ['20 ft.', '6 m'],
    resistances: ['Immune to poison and exhaustion', 'Immunisé contre le poison et l’épuisement'],
    features: [
      'Undead Fortitude. At 0 hit points, it makes a Constitution save (DC 5 plus the damage taken) and stays up with 1 hit point if it succeeds. Not against radiant damage or a critical hit.',
      'Robustesse des morts-vivants. À 0 point de vie, il fait une sauvegarde de Constitution (DD 5 plus les dégâts subis) et reste debout avec 1 point de vie s’il réussit. Sauf contre des dégâts radiants ou un coup critique.',
    ],
    attacks: [
      {
        name: ['Slam', 'Coup'],
        bonus: '+3',
        damage: ['1d8 + 1 bludgeoning', '1d8 + 1 contondants'],
        range: CLOSE,
      },
    ],
    corrected: { 'save.wis': 0 },
  },
  ghoul: {
    name: ['Ghoul', 'Goule'],
    figure: 'ghoul',
    species: ['Undead', 'Mort-vivant'],
    size: 'medium',
    scores: [13, 15, 10, 7, 10, 6],
    armor: 12,
    hp: 22,
    hitDice: '5d8',
    speed: ['30 ft.', '9 m'],
    resistances: [
      'Immune to poison, charm and exhaustion',
      'Immunisée contre le poison, le charme et l’épuisement',
    ],
    features: TWICE.bites,
    attacks: [
      {
        name: ['Bite', 'Morsure'],
        bonus: '+4',
        damage: ['1d6 + 2 piercing', '1d6 + 2 perforants'],
        range: CLOSE,
        note: ['plus 1d6 necrotic', 'plus 1d6 nécrotiques'],
      },
      {
        name: ['Claw', 'Griffes'],
        bonus: '+4',
        damage: ['1d4 + 2 slashing', '1d4 + 2 tranchants'],
        range: CLOSE,
        note: [
          'Constitution save, DC 10, or paralysed until the end of its next turn; not undead or elves',
          'Sauvegarde de Constitution, DD 10, ou paralysé jusqu’à la fin de son prochain tour ; ni mort-vivant ni elfe',
        ],
      },
    ],
  },
  goblin: {
    name: ['Goblin', 'Gobelin'],
    figure: 'rogue',
    species: ['Fey', 'Fée'],
    size: 'small',
    scores: [8, 15, 10, 10, 8, 8],
    armor: 15,
    hp: 10,
    hitDice: '3d6',
    speed: ['30 ft.', '9 m'],
    features: [
      'Nimble Escape. It disengages or hides as a bonus action.',
      'Fuite agile. Il se désengage ou se cache en action bonus.',
    ],
    attacks: [
      {
        name: ['Scimitar', 'Cimeterre'],
        bonus: '+4',
        damage: ['1d6 + 2 slashing', '1d6 + 2 tranchants'],
        range: CLOSE,
        note: ['plus 1d4 with advantage', 'plus 1d4 avec un avantage'],
      },
      {
        name: ['Shortbow', 'Arc court'],
        bonus: '+4',
        damage: ['1d6 + 2 piercing', '1d6 + 2 perforants'],
        range: BOW,
        note: ['plus 1d4 with advantage', 'plus 1d4 avec un avantage'],
      },
    ],
  },
  bandit: {
    name: ['Bandit', 'Bandit'],
    figure: 'scav',
    species: ['Humanoid', 'Humanoïde'],
    size: 'medium',
    scores: [11, 12, 12, 10, 10, 10],
    armor: 12,
    hp: 11,
    hitDice: '2d8 + 2',
    speed: ['30 ft.', '9 m'],
    attacks: [
      {
        name: ['Scimitar', 'Cimeterre'],
        bonus: '+3',
        damage: ['1d6 + 1 slashing', '1d6 + 1 tranchants'],
        range: CLOSE,
      },
      {
        name: ['Light crossbow', 'Arbalète légère'],
        bonus: '+3',
        damage: ['1d8 + 1 piercing', '1d8 + 1 perforants'],
        range: BOW,
      },
    ],
  },
  guard: {
    name: ['Guard', 'Garde'],
    figure: 'knight',
    species: ['Humanoid', 'Humanoïde'],
    size: 'medium',
    scores: [13, 12, 12, 10, 11, 10],
    armor: 16,
    hp: 11,
    hitDice: '2d8 + 2',
    speed: ['30 ft.', '9 m'],
    attacks: [
      {
        name: ['Spear', 'Lance'],
        bonus: '+3',
        damage: ['1d6 + 1 piercing', '1d6 + 1 perforants'],
        range: ['5 ft., thrown 20 to 60 ft.', '1,50 m, lancée 6 à 18 m'],
      },
    ],
  },
  wolf: {
    name: ['Wolf', 'Loup'],
    figure: 'beast',
    species: ['Beast', 'Bête'],
    size: 'medium',
    scores: [14, 15, 12, 3, 12, 6],
    armor: 12,
    hp: 11,
    hitDice: '2d8 + 2',
    speed: ['40 ft.', '12 m'],
    features: [
      'Pack Tactics. It attacks with advantage when an ally stands within 5 feet of its target.',
      'Tactique de meute. Il attaque avec un avantage quand un allié est à 1,50 m de sa cible.',
    ],
    attacks: [
      {
        name: ['Bite', 'Morsure'],
        bonus: '+4',
        damage: ['1d6 + 2 piercing', '1d6 + 2 perforants'],
        range: CLOSE,
        note: [
          'The target falls prone if Medium or smaller',
          'La cible de taille Moyenne ou moins tombe à terre',
        ],
      },
    ],
  },
  spider: {
    name: ['Giant spider', 'Araignée géante'],
    figure: 'spider',
    species: ['Beast', 'Bête'],
    size: 'large',
    scores: [14, 16, 12, 2, 11, 4],
    armor: 14,
    hp: 26,
    hitDice: '4d10 + 4',
    speed: ['30 ft., climbs', '9 m, grimpe'],
    features: [
      'It walks on walls, ceilings and webs without any difficulty.',
      'Elle marche sur les murs, les plafonds et les toiles sans difficulté.',
    ],
    attacks: [
      {
        name: ['Bite', 'Morsure'],
        bonus: '+5',
        damage: ['1d8 + 3 piercing', '1d8 + 3 perforants'],
        range: CLOSE,
        note: ['plus 2d6 poison', 'plus 2d6 de poison'],
      },
      {
        name: ['Web', 'Toile'],
        damage: ['Dexterity save, DC 13', 'Dextérité, DD 13'],
        range: ['60 ft.', '18 m'],
        note: [
          'Restrained until the web is destroyed (AC 10, 5 HP). Recharge 5-6',
          'Entravé jusqu’à la destruction de la toile (CA 10, 5 PV). Recharge 5-6',
        ],
      },
    ],
  },
  ogre: {
    name: ['Ogre', 'Ogre'],
    figure: 'warrior',
    species: ['Giant', 'Géant'],
    size: 'large',
    scores: [19, 8, 16, 5, 7, 7],
    armor: 11,
    hp: 68,
    hitDice: '8d10 + 24',
    speed: ['40 ft.', '12 m'],
    attacks: [
      {
        name: ['Greatclub', 'Gourdin'],
        bonus: '+6',
        damage: ['2d8 + 4 bludgeoning', '2d8 + 4 contondants'],
        range: CLOSE,
      },
      {
        name: ['Javelin', 'Javelot'],
        bonus: '+6',
        damage: ['2d6 + 4 piercing', '2d6 + 4 perforants'],
        range: ['5 ft., thrown 30 to 120 ft.', '1,50 m, lancé 9 à 36 m'],
      },
    ],
  },
  ooze: {
    name: ['Gray ooze', 'Vase grise'],
    figure: 'slime',
    species: ['Ooze', 'Vase'],
    size: 'medium',
    scores: [12, 6, 16, 1, 6, 2],
    armor: 9,
    hp: 22,
    hitDice: '3d8 + 9',
    speed: ['10 ft., climbs', '3 m, grimpe'],
    resistances: ['Resists acid, cold and fire', 'Résiste à l’acide, au froid et au feu'],
    features: [
      'It slips through a gap one inch wide. A nonmagical weapon that touches it takes a −1 penalty each time, and breaks at −5.',
      'Elle passe par une fente de 2,5 cm. Une arme non magique qui la touche prend un malus de −1 à chaque fois, et se brise à −5.',
    ],
    attacks: [
      {
        name: ['Pseudopod', 'Pseudopode'],
        bonus: '+3',
        damage: ['2d8 + 1 acid', '2d8 + 1 d’acide'],
        range: CLOSE,
        note: ['Nonmagical armour loses 1 AC', 'L’armure non magique perd 1 de CA'],
      },
    ],
  },
  dragon: {
    name: ['Red dragon wyrmling', 'Dragonnet rouge'],
    figure: 'dragon',
    species: ['Dragon', 'Dragon'],
    size: 'medium',
    scores: [19, 10, 17, 12, 11, 15],
    armor: 17,
    hp: 75,
    hitDice: '10d8 + 30',
    speed: ['30 ft., flies 60 ft.', '9 m, vole 18 m'],
    resistances: ['Immune to fire', 'Immunisé contre le feu'],
    features: TWICE.rends,
    attacks: [
      {
        name: ['Rend', 'Lacération'],
        bonus: '+6',
        damage: ['1d10 + 4 slashing', '1d10 + 4 tranchants'],
        range: CLOSE,
        note: ['plus 1d6 fire', 'plus 1d6 de feu'],
      },
      {
        name: ['Fire breath', 'Souffle de feu'],
        damage: ['7d6 fire', '7d6 de feu'],
        range: ['15 ft. cone', 'Cône de 4,50 m'],
        note: [
          'Dexterity save, DC 13, for half. Recharge 5-6',
          'Sauvegarde de Dextérité, DD 13, pour la moitié. Recharge 5-6',
        ],
      },
    ],
    corrected: { initiative: 2, 'save.dex': 2, 'save.wis': 2 },
  },
  armor: {
    name: ['Animated armour', 'Armure animée'],
    figure: 'robot',
    species: ['Construct', 'Artificiel'],
    size: 'medium',
    scores: [14, 11, 13, 1, 3, 1],
    armor: 18,
    hp: 33,
    hitDice: '6d8 + 6',
    speed: ['25 ft.', '7,50 m'],
    resistances: [
      'Immune to poison, psychic damage and fear',
      'Immunisée contre le poison, les dégâts psychiques et la peur',
    ],
    features: TWICE.slams,
    attacks: [
      {
        name: ['Slam', 'Coup'],
        bonus: '+4',
        damage: ['1d6 + 2 bludgeoning', '1d6 + 2 contondants'],
        range: CLOSE,
      },
    ],
    corrected: { initiative: 2 },
  },
} as const satisfies Record<string, Foe>;
export type FoeKey = keyof typeof FOES;
export const FOE_KEYS = Object.keys(FOES) as FoeKey[];

/** Fills in the sheet of a ready-made enemy, in the language of the reader. */
export function readyFoe(
  key: FoeKey,
  language: 'en' | 'fr',
): { readonly name: string; readonly figure: Figure; readonly sheet: Sheet } {
  const foe: Foe = FOES[key];
  /** Picks the text of the language; what the enemy does not have stays empty. */
  const say = (text: Both | undefined) => text?.[language === 'en' ? 0 : 1] ?? '';
  const attacks: Attack[] = foe.attacks.map(({ name, bonus, damage, range, note }) => ({
    name: say(name),
    bonus: bonus ?? '',
    damage: say(damage),
    range: say(range),
    note: say(note),
    secret: false,
  }));
  const abilities = Object.fromEntries(
    ABILITIES.map((ability, at) => [ability, foe.scores[at]!]),
  ) as Sheet['abilities'];
  return {
    name: say(foe.name),
    figure: foe.figure,
    sheet: {
      ...EMPTY_SHEET,
      species: say(foe.species),
      size: say(SIZES[foe.size]),
      abilities,
      armor: foe.armor,
      hp: foe.hp,
      maxHp: foe.hp,
      hitDice: foe.hitDice,
      speed: say(foe.speed),
      resistances: say(foe.resistances),
      features: say(foe.features),
      attacks,
      corrected: foe.corrected ?? {},
    },
  };
}
