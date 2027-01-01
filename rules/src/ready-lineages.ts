import type { Both } from './both.ts';
import type { ReadyGain } from './ready.ts';

/** One of the lineages of a species. */
export interface ReadyLineage {
  /** What its button says. */
  readonly short: Both;
  readonly about: Both;
  /** What the sheet says: the species, told more closely. */
  readonly name: Both;
  /** How the sheet may also say it. */
  readonly also?: readonly string[];
  readonly speed?: Both;
  /** The damage it resists. */
  readonly resistance?: Both;
  readonly gains: readonly ReadyGain[];
}

/** What a species asks when it is chosen. */
export interface ReadyLineages {
  readonly question: Both;
  /** The features that only ask the question: the lineage replaces them. */
  readonly asks: readonly string[];
  /** The lineage casts spells, with an ability to choose. */
  readonly casts?: boolean;
  /** The lineages are put together by what is said about them. */
  readonly grouped?: boolean;
  readonly options: Readonly<Record<string, ReadyLineage>>;
}

/** A spell of a lineage, known from level 3 or 5. */
function spell(level: 3 | 5, name: Both): ReadyGain {
  return [
    level,
    name,
    ['This spell is free once per long rest.', 'Ce sort est gratuit une fois par repos long.'],
  ];
}

const FAR_DARK: ReadyGain = [
  1,
  ['Darkvision', 'Vision dans le noir'],
  ['Within 120 ft.', 'À 36 m.'],
];

/** The types of damage of the dragons, with the words that follow “damage”. */
const DAMAGE = {
  acid: [
    ['Acid', 'Acide'],
    ['acid', 'd’acide'],
  ],
  cold: [
    ['Cold', 'Froid'],
    ['cold', 'de froid'],
  ],
  fire: [
    ['Fire', 'Feu'],
    ['fire', 'de feu'],
  ],
  lightning: [
    ['Lightning', 'Foudre'],
    ['lightning', 'de foudre'],
  ],
  poison: [
    ['Poison', 'Poison'],
    ['poison', 'de poison'],
  ],
} as const satisfies Record<string, readonly [Both, Both]>;

/** Writes the lineage of a dragon: what it resists, and its breath. */
function dragon(
  short: Both,
  type: keyof typeof DAMAGE,
  french: string,
  also: readonly string[] = [],
): ReadyLineage {
  const [title, [en, fr]] = DAMAGE[type];
  return {
    short,
    about: title,
    name: [`${short[0]} dragonborn`, `Drakéide ${french}`],
    also: [
      `Dragonborn (${short[0]})`,
      `Drakéide (${short[1]})`,
      ...also.map((word) => `Drakéide ${word}`),
    ],
    resistance: [title[0].toLowerCase(), title[1].toLowerCase()],
    gains: [
      [
        1,
        [`${short[0]} dragon`, `Dragon ${french}`],
        [`You resist ${en} damage.`, `Tu résistes aux dégâts ${fr}.`],
      ],
      [
        1,
        [`${title[0]} breath`, `Souffle ${fr}`],
        [
          `In place of an attack: a 15 ft. cone or a 30 ft. line, 1d10 ${en} damage (2d10 at level 5, 3d10 at 11, 4d10 at 17), half on a Dexterity save (DC 8 + Constitution + proficiency). As many times as your proficiency bonus per long rest.`,
          `À la place d’une attaque : un cône de 4,50 m ou une ligne de 9 m, 1d10 dégâts ${fr} (2d10 au niveau 5, 3d10 au 11, 4d10 au 17), la moitié si la sauvegarde de Dextérité est réussie (DD 8 + Constitution + maîtrise). Autant de fois que ton bonus de maîtrise par repos long.`,
        ],
      ],
    ],
  };
}

/** Writes the lineage of a giant: one power, used a few times a day. */
function giant(short: Both, french: string, about: Both, name: Both, power: Both): ReadyLineage {
  return {
    short,
    about,
    name: [`${short[0]} goliath`, `Goliath ${french}`],
    also: [`Goliath (${short[0]})`, `Goliath (${short[1]})`],
    gains: [
      [
        1,
        name,
        [
          `${power[0]} As many times as your proficiency bonus per long rest.`,
          `${power[1]} Autant de fois que ton bonus de maîtrise par repos long.`,
        ],
      ],
    ],
  };
}

/** Writes the legacy of a tiefling: a resistance, a spell without limit and two spells to come. */
function legacy(
  short: Both,
  about: Both,
  feminine: string,
  [resistance, damage]: readonly [Both, Both],
  [cantrip, third, fifth]: readonly [Both, Both, Both],
): ReadyLineage {
  return {
    short,
    about,
    name: [`${short[0]} tiefling`, `Tieffelin ${short[1].toLowerCase()}`],
    also: [`Tieffeline ${feminine}`, `Tieffelin (${short[1]})`, `Tiefling (${short[0]})`],
    resistance,
    gains: [
      [
        1,
        [`${short[0]} legacy`, `Héritage ${short[1].toLowerCase()}`],
        [
          `You resist ${damage[0]} damage. You know ${cantrip[0]}.`,
          `Tu résistes aux dégâts ${damage[1]}. Tu connais ${cantrip[1]}.`,
        ],
      ],
      spell(3, third),
      spell(5, fifth),
    ],
  };
}

/** The lineages of the free rules. Shortened from the System Reference Document 5.2.1 (CC-BY-4.0). */
export const LINEAGES: Readonly<Record<string, ReadyLineages>> = {
  dragonborn: {
    question: ['Which dragon?', 'De quel dragon ?'],
    asks: ['Draconic Ancestry', 'Breath Weapon'],
    grouped: true,
    options: {
      copper: dragon(['Copper', 'Cuivre'], 'acid', 'de cuivre'),
      black: dragon(['Black', 'Noir'], 'acid', 'noir', ['noire']),
      brass: dragon(['Brass', 'Airain'], 'fire', 'd’airain'),
      gold: dragon(['Gold', 'Or'], 'fire', 'd’or'),
      red: dragon(['Red', 'Rouge'], 'fire', 'rouge'),
      blue: dragon(['Blue', 'Bleu'], 'lightning', 'bleu', ['bleue']),
      bronze: dragon(['Bronze', 'Bronze'], 'lightning', 'de bronze'),
      silver: dragon(['Silver', 'Argent'], 'cold', 'd’argent'),
      white: dragon(['White', 'Blanc'], 'cold', 'blanc', ['blanche']),
      green: dragon(['Green', 'Vert'], 'poison', 'vert', ['verte']),
    },
  },
  elf: {
    question: ['Which lineage?', 'Quel lignage ?'],
    asks: ['Elven Lineage'],
    casts: true,
    options: {
      drow: {
        short: ['Drow', 'Drow'],
        about: [
          'Sees 120 ft. away in the dark, plays with lights.',
          'Voit à 36 m dans le noir, joue avec les lumières.',
        ],
        name: ['Drow', 'Drow'],
        also: [
          'Elfe drow',
          'Elfe noir',
          'Elfe noire',
          'Drow elf',
          'Dark elf',
          'Elf (Drow)',
          'Elfe (Drow)',
        ],
        gains: [
          [1, ['Drow', 'Drow'], ['You know Dancing Lights.', 'Tu connais Lumières dansantes.']],
          FAR_DARK,
          spell(3, ['Faerie Fire', 'Lueurs féeriques']),
          spell(5, ['Darkness', 'Ténèbres']),
        ],
      },
      high: {
        short: ['High elf', 'Haut-elfe'],
        about: [
          'Knows a wizard cantrip of their choice.',
          'Connaît un tour de magicien, au choix.',
        ],
        name: ['High elf', 'Haut-elfe'],
        also: ['Haut elfe', 'Haute-elfe', 'Haute elfe', 'High-elf', 'Elf (High)'],
        gains: [
          [
            1,
            ['High elf', 'Haut-elfe'],
            [
              'You know Prestidigitation. After a long rest, you can replace it with another wizard cantrip.',
              'Tu connais Prestidigitation. Après un repos long, tu peux la remplacer par un autre tour de magicien.',
            ],
          ],
          spell(3, ['Detect Magic', 'Détection de la magie']),
          spell(5, ['Misty Step', 'Pas brumeux']),
        ],
      },
      wood: {
        short: ['Wood elf', 'Elfe sylvestre'],
        about: ['Faster, close to nature.', 'Plus rapide, proche de la nature.'],
        name: ['Wood elf', 'Elfe sylvestre'],
        also: ['Elfe des bois', 'Wood-elf', 'Elf (Wood)'],
        speed: ['35 ft.', '10,50 m'],
        gains: [
          [
            1,
            ['Wood elf', 'Elfe sylvestre'],
            ['Speed of 35 ft. You know Druidcraft.', 'Vitesse de 10,50 m. Tu connais Druidisme.'],
          ],
          spell(3, ['Longstrider', 'Grande foulée']),
          spell(5, ['Pass without Trace', 'Passage sans trace']),
        ],
      },
    },
  },
  gnome: {
    question: ['Which lineage?', 'Quel lignage ?'],
    asks: ['Gnomish Lineage'],
    casts: true,
    options: {
      forest: {
        short: ['Forest gnome', 'Gnome des forêts'],
        about: ['Makes illusions, talks to animals.', 'Crée des illusions, parle aux animaux.'],
        name: ['Forest gnome', 'Gnome des forêts'],
        also: ['Gnome des bois', 'Gnome (Forest)'],
        gains: [
          [
            1,
            ['Forest gnome', 'Gnome des forêts'],
            [
              'You know Minor Illusion, and Speak with Animals is free as many times as your proficiency bonus per long rest.',
              'Tu connais Illusion mineure, et Communication avec les animaux est gratuit autant de fois que ton bonus de maîtrise par repos long.',
            ],
          ],
        ],
      },
      rock: {
        short: ['Rock gnome', 'Gnome des roches'],
        about: [
          'Repairs everything, builds small devices.',
          'Répare tout, fabrique de petits mécanismes.',
        ],
        name: ['Rock gnome', 'Gnome des roches'],
        also: ['Gnome des rochers', 'Gnome (Rock)'],
        gains: [
          [
            1,
            ['Rock gnome', 'Gnome des roches'],
            [
              'You know Mending and Prestidigitation. In 10 minutes, you build a small clockwork device that lasts 8 hours, three at most.',
              'Tu connais Réparation et Prestidigitation. En 10 minutes, tu fabriques un petit mécanisme qui dure 8 heures, trois au plus.',
            ],
          ],
        ],
      },
    },
  },
  goliath: {
    question: ['Which giants?', 'De quels géants ?'],
    asks: ['Giant Ancestry'],
    options: {
      cloud: giant(
        ['Cloud', 'Nuages'],
        'des nuages',
        ['Teleports a few steps away.', 'Se téléporte à quelques pas.'],
        ['Cloud’s Jaunt', 'Saut des nuages'],
        [
          'Bonus action: teleport up to 30 ft. to a free space you see.',
          'Action bonus : téléporte-toi à 9 m au plus, sur une case libre que tu vois.',
        ],
      ),
      fire: giant(
        ['Fire', 'Feu'],
        'du feu',
        ['Burns those it hits.', 'Brûle ceux que ses coups touchent.'],
        ['Fire’s Burn', 'Brûlure du feu'],
        ['On a hit: 1d10 more fire damage.', 'Quand tu touches : 1d10 dégâts de feu en plus.'],
      ),
      frost: giant(
        ['Frost', 'Givre'],
        'du givre',
        ['Chills and slows those it hits.', 'Glace et ralentit ceux que ses coups touchent.'],
        ['Frost’s Chill', 'Morsure du givre'],
        [
          'On a hit: 1d6 more cold damage, and 10 ft. less speed until your next turn.',
          'Quand tu touches : 1d6 dégâts de froid en plus, et 3 m de vitesse en moins jusqu’à ton prochain tour.',
        ],
      ),
      hill: giant(
        ['Hill', 'Collines'],
        'des collines',
        ['Knocks down those it hits.', 'Fait tomber ceux que ses coups touchent.'],
        ['Hill’s Tumble', 'Culbute des collines'],
        [
          'On a hit: a Large or smaller target falls prone.',
          'Quand tu touches : une cible de taille Grande au plus tombe à terre.',
        ],
      ),
      stone: giant(
        ['Stone', 'Pierre'],
        'de la pierre',
        ['Takes less damage.', 'Encaisse mieux les coups.'],
        ['Stone’s Endurance', 'Endurance de la pierre'],
        [
          'Reaction, when you take damage: 1d12 + Constitution less.',
          'Réaction, quand tu subis des dégâts : 1d12 + Constitution en moins.',
        ],
      ),
      storm: giant(
        ['Storm', 'Tempêtes'],
        'des tempêtes',
        ['Answers a blow with thunder.', 'Répond aux coups par le tonnerre.'],
        ['Storm’s Thunder', 'Tonnerre des tempêtes'],
        [
          'Reaction, when a creature within 60 ft. damages you: 1d8 thunder damage to it.',
          'Réaction, quand une créature à 18 m au plus te blesse : 1d8 dégâts de tonnerre pour elle.',
        ],
      ),
    },
  },
  tiefling: {
    question: ['Which legacy?', 'Quel héritage ?'],
    asks: ['Fiendish Legacy'],
    casts: true,
    options: {
      abyssal: legacy(
        ['Abyssal', 'Abyssal'],
        ['Resists poison, and uses it.', 'Résiste au poison, et s’en sert.'],
        'abyssale',
        [
          ['poison', 'poison'],
          ['poison', 'de poison'],
        ],
        [
          ['Poison Spray', 'Bouffée de poison'],
          ['Ray of Sickness', 'Rayon empoisonné'],
          ['Hold Person', 'Immobilisation de personne'],
        ],
      ),
      chthonic: legacy(
        ['Chthonic', 'Chthonien'],
        ['Close to death, resists necrotic damage.', 'Proche de la mort, résiste au nécrotique.'],
        'chthonienne',
        [
          ['necrotic', 'nécrotique'],
          ['necrotic', 'nécrotiques'],
        ],
        [
          ['Chill Touch', 'Contact glacial'],
          ['False Life', 'Simulacre de vie'],
          ['Ray of Enfeeblement', 'Rayon affaiblissant'],
        ],
      ),
      infernal: legacy(
        ['Infernal', 'Infernal'],
        ['Resists fire, and throws it.', 'Résiste au feu, et le lance.'],
        'infernale',
        [
          ['fire', 'feu'],
          ['fire', 'de feu'],
        ],
        [
          ['Fire Bolt', 'Trait de feu'],
          ['Hellish Rebuke', 'Représailles infernales'],
          ['Darkness', 'Ténèbres'],
        ],
      ),
    },
  },
};

/** What the first line of a lineage adds once its ability is chosen. */
export const CAST_WITH = {
  int: ['Its spells use Intelligence.', 'Ses sorts utilisent l’Intelligence.'],
  wis: ['Its spells use Wisdom.', 'Ses sorts utilisent la Sagesse.'],
  cha: ['Its spells use Charisma.', 'Ses sorts utilisent le Charisme.'],
} as const satisfies Record<string, Both>;
