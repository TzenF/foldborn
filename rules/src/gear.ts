import type { Both } from './both.ts';
import { plain } from './choices.ts';

/** An ordinary object of the rules: what it is called, what it costs, and what it does when it does something. */
export interface Gear {
  readonly key: string;
  readonly name: Both;
  readonly kind: 'weapon' | 'armor' | 'potion' | 'plain';
  /** Its French name is feminine: « une corde ». */
  readonly feminine: boolean;
  /** In copper pieces. */
  readonly price: number;
  /** In kilograms, like everything on a sheet. */
  readonly weight: number | null;
  readonly about: Both;
}

/** What a hundred copper pieces make, and ten. */
const GOLD = 100;
const SILVER = 10;

/** Name, price and weight of something, then what it does. A French name that starts with « * » is feminine. */
type Line = readonly [en: string, fr: string, price: number, weight: number | null, about?: Both];

const SHARP: Both = ['slashing', 'tranchants'];
const BLUNT: Both = ['bludgeoning', 'contondants'];
const POINTED: Both = ['piercing', 'perforants'];

/** The properties of a weapon, in the words of the rules. */
const PROPERTIES = {
  finesse: ['finesse', 'finesse'],
  light: ['light', 'légère'],
  heavy: ['heavy', 'lourde'],
  reach: ['reach', 'allonge'],
  loading: ['loading', 'chargement'],
  two: ['two-handed', 'à deux mains'],
  mount: ['two-handed unless mounted', 'à deux mains sauf à cheval'],
} as const satisfies Record<string, Both>;

/** Says what a weapon does: its dice, its two-handed dice, how far it goes, then its properties. */
function hits(
  dice: string,
  type: Both,
  properties: readonly (keyof typeof PROPERTIES)[] = [],
  more: { two?: string; thrown?: [number, number]; range?: [number, number] } = {},
): Both {
  const far = more.thrown ?? more.range;
  /** Turns feet into metres, the way the French books do. */
  const metres = (feet: number) => `${(feet * 3) / 10}`.replace('.', ',');
  const english = [
    ...(more.two ? [`${more.two} with two hands`] : []),
    ...(far ? [`${more.thrown ? 'thrown ' : ''}${far[0]} ft., up to ${far[1]} ft.`] : []),
    ...properties.map((property) => PROPERTIES[property][0]),
  ];
  const french = [
    ...(more.two ? [`${more.two} à deux mains`] : []),
    ...(far
      ? [`${more.thrown ? 'lancée à ' : ''}${metres(far[0])} m, jusqu’à ${metres(far[1])} m`]
      : []),
    ...properties.map((property) => PROPERTIES[property][1]),
  ];
  return [
    `${[`${dice} ${type[0]}`, ...english].join(', ')}.`,
    `${[`${dice} ${type[1]}`, ...french].join(', ')}.`,
  ];
}

/** Says what an armor is worth. */
function protects(base: number, dex: 'all' | 'two' | 'none', strength = 0, loud = false): Both {
  const english = { all: ' + Dexterity', two: ' + Dexterity (2 at most)', none: '' }[dex];
  const french = { all: ' + Dextérité', two: ' + Dextérité (2 au plus)', none: '' }[dex];
  return [
    `Armor Class ${base}${english}.${strength ? ` Strength ${strength} needed.` : ''}${loud ? ' Disadvantage on Stealth checks.' : ''}`,
    `Classe d’armure ${base}${french}.${strength ? ` Demande ${strength} en Force.` : ''}${loud ? ' Désavantage aux tests de Discrétion.' : ''}`,
  ];
}

/** Says what a tool helps with. */
function tool(ability: Both, en: string, fr: string): Both {
  return [`${ability[0]}. ${en}`, `${ability[1]}. ${fr}`];
}
const STR: Both = ['Strength', 'Force'];
const DEX: Both = ['Dexterity', 'Dextérité'];
const INT: Both = ['Intelligence', 'Intelligence'];
const WIS: Both = ['Wisdom', 'Sagesse'];
const CHA: Both = ['Charisma', 'Charisme'];

const WEAPONS = {
  club: ['Club', 'Gourdin', SILVER, 1, hits('1d4', BLUNT, ['light'])],
  dagger: [
    'Dagger',
    '*Dague',
    2 * GOLD,
    0.5,
    hits('1d4', POINTED, ['finesse', 'light'], { thrown: [20, 60] }),
  ],
  greatclub: ['Greatclub', '*Massue', 2 * SILVER, 5, hits('1d8', BLUNT, ['two'])],
  handaxe: [
    'Handaxe',
    '*Hachette',
    5 * GOLD,
    1,
    hits('1d6', SHARP, ['light'], { thrown: [20, 60] }),
  ],
  javelin: ['Javelin', '*Javeline', 5 * SILVER, 1, hits('1d6', POINTED, [], { thrown: [30, 120] })],
  'light-hammer': [
    'Light hammer',
    'Marteau léger',
    2 * GOLD,
    1,
    hits('1d4', BLUNT, ['light'], { thrown: [20, 60] }),
  ],
  mace: ['Mace', '*Masse d’armes', 5 * GOLD, 2, hits('1d6', BLUNT)],
  quarterstaff: ['Quarterstaff', 'Bâton', 2 * SILVER, 2, hits('1d6', BLUNT, [], { two: '1d8' })],
  sickle: ['Sickle', '*Serpe', GOLD, 1, hits('1d4', SHARP, ['light'])],
  spear: ['Spear', '*Lance', GOLD, 1.5, hits('1d6', POINTED, [], { two: '1d8', thrown: [20, 60] })],
  dart: ['Dart', '*Fléchette', 5, 0.125, hits('1d4', POINTED, ['finesse'], { thrown: [20, 60] })],
  'light-crossbow': [
    'Light crossbow',
    '*Arbalète légère',
    25 * GOLD,
    2.5,
    hits('1d8', POINTED, ['loading', 'two'], { range: [80, 320] }),
  ],
  shortbow: [
    'Shortbow',
    'Arc court',
    25 * GOLD,
    1,
    hits('1d6', POINTED, ['two'], { range: [80, 320] }),
  ],
  sling: ['Sling', '*Fronde', SILVER, null, hits('1d4', BLUNT, [], { range: [30, 120] })],
  battleaxe: ['Battleaxe', '*Hache d’armes', 10 * GOLD, 2, hits('1d8', SHARP, [], { two: '1d10' })],
  flail: ['Flail', 'Fléau', 10 * GOLD, 1, hits('1d8', BLUNT)],
  glaive: ['Glaive', '*Coutille', 20 * GOLD, 3, hits('1d10', SHARP, ['heavy', 'reach', 'two'])],
  greataxe: ['Greataxe', '*Grande hache', 30 * GOLD, 3.5, hits('1d12', SHARP, ['heavy', 'two'])],
  greatsword: [
    'Greatsword',
    '*Épée à deux mains',
    50 * GOLD,
    3,
    hits('2d6', SHARP, ['heavy', 'two']),
  ],
  halberd: ['Halberd', '*Hallebarde', 20 * GOLD, 3, hits('1d10', SHARP, ['heavy', 'reach', 'two'])],
  lance: [
    'Lance',
    '*Lance d’arçon',
    10 * GOLD,
    3,
    hits('1d10', POINTED, ['heavy', 'reach', 'mount']),
  ],
  longsword: ['Longsword', '*Épée longue', 15 * GOLD, 1.5, hits('1d8', SHARP, [], { two: '1d10' })],
  maul: ['Maul', 'Maillet d’armes', 10 * GOLD, 5, hits('2d6', BLUNT, ['heavy', 'two'])],
  morningstar: ['Morningstar', '*Morgenstern', 15 * GOLD, 2, hits('1d8', POINTED)],
  pike: ['Pike', '*Pique', 5 * GOLD, 9, hits('1d10', POINTED, ['heavy', 'reach', 'two'])],
  rapier: ['Rapier', '*Rapière', 25 * GOLD, 1, hits('1d8', POINTED, ['finesse'])],
  scimitar: ['Scimitar', 'Cimeterre', 25 * GOLD, 1.5, hits('1d6', SHARP, ['finesse', 'light'])],
  shortsword: [
    'Shortsword',
    '*Épée courte',
    10 * GOLD,
    1,
    hits('1d6', POINTED, ['finesse', 'light']),
  ],
  trident: [
    'Trident',
    'Trident',
    5 * GOLD,
    2,
    hits('1d8', POINTED, [], { two: '1d10', thrown: [20, 60] }),
  ],
  warhammer: [
    'Warhammer',
    'Marteau de guerre',
    15 * GOLD,
    2.5,
    hits('1d8', BLUNT, [], { two: '1d10' }),
  ],
  'war-pick': ['War pick', 'Pic de guerre', 5 * GOLD, 1, hits('1d8', POINTED, [], { two: '1d10' })],
  whip: ['Whip', 'Fouet', 2 * GOLD, 1.5, hits('1d4', SHARP, ['finesse', 'reach'])],
  blowgun: [
    'Blowgun',
    '*Sarbacane',
    10 * GOLD,
    0.5,
    hits('1', POINTED, ['loading'], { range: [25, 100] }),
  ],
  'hand-crossbow': [
    'Hand crossbow',
    '*Arbalète de poing',
    75 * GOLD,
    1.5,
    hits('1d6', POINTED, ['light', 'loading'], { range: [30, 120] }),
  ],
  'heavy-crossbow': [
    'Heavy crossbow',
    '*Arbalète lourde',
    50 * GOLD,
    9,
    hits('1d10', POINTED, ['heavy', 'loading', 'two'], { range: [100, 400] }),
  ],
  longbow: [
    'Longbow',
    'Arc long',
    50 * GOLD,
    1,
    hits('1d8', POINTED, ['heavy', 'two'], { range: [150, 600] }),
  ],
  musket: [
    'Musket',
    'Mousquet',
    500 * GOLD,
    5,
    hits('1d12', POINTED, ['loading', 'two'], { range: [40, 120] }),
  ],
  pistol: [
    'Pistol',
    'Pistolet',
    250 * GOLD,
    1.5,
    hits('1d10', POINTED, ['loading'], { range: [30, 90] }),
  ],
} as const satisfies Record<string, Line>;

/** What is shot, one piece at a time. */
const AMMUNITION = {
  arrow: ['Arrow', '*Flèche', 5, 0.025],
  bolt: ['Crossbow bolt', 'Carreau d’arbalète', 5, 0.0375],
  bullet: ['Firearm bullet', '*Balle d’arme à feu', 30, 0.1],
  needle: ['Blowgun needle', '*Aiguille de sarbacane', 2, 0.01],
} as const satisfies Record<string, Line>;

const ARMORS = {
  padded: ['Padded armor', '*Armure matelassée', 5 * GOLD, 4, protects(11, 'all', 0, true)],
  leather: ['Leather armor', '*Armure de cuir', 10 * GOLD, 5, protects(11, 'all')],
  studded: ['Studded leather armor', '*Armure de cuir clouté', 45 * GOLD, 6.5, protects(12, 'all')],
  hide: ['Hide armor', '*Armure de peau', 10 * GOLD, 6, protects(12, 'two')],
  'chain-shirt': ['Chain shirt', '*Chemise de mailles', 50 * GOLD, 10, protects(13, 'two')],
  scale: ['Scale mail', '*Armure d’écailles', 50 * GOLD, 22.5, protects(14, 'two', 0, true)],
  breastplate: ['Breastplate', '*Cuirasse', 400 * GOLD, 10, protects(14, 'two')],
  'half-plate': [
    'Half plate armor',
    '*Armure demi-plaques',
    750 * GOLD,
    20,
    protects(15, 'two', 0, true),
  ],
  ring: ['Ring mail', '*Armure d’anneaux', 30 * GOLD, 20, protects(14, 'none', 0, true)],
  'chain-mail': [
    'Chain mail',
    '*Cotte de mailles',
    75 * GOLD,
    27.5,
    protects(16, 'none', 13, true),
  ],
  splint: ['Splint armor', '*Armure à lattes', 200 * GOLD, 30, protects(17, 'none', 15, true)],
  plate: ['Plate armor', '*Armure de plaques', 1500 * GOLD, 32.5, protects(18, 'none', 15, true)],
  shield: ['Shield', 'Bouclier', 10 * GOLD, 3, ['+2 to Armor Class.', '+2 à la classe d’armure.']],
} as const satisfies Record<string, Line>;

const FLUIDS = {
  acid: [
    'Acid',
    'Acide, une fiole',
    25 * GOLD,
    0.5,
    [
      'In place of an attack, throw it within 20 ft.: Dexterity save, or 2d6 acid damage.',
      'À la place d’une attaque, lance-le à 6 m ou moins : sauvegarde de Dextérité, ou 2d6 dégâts d’acide.',
    ],
  ],
  fire: [
    'Alchemist’s fire',
    'Feu grégeois, une fiole',
    50 * GOLD,
    0.5,
    [
      'In place of an attack, throw it within 20 ft.: Dexterity save, or 1d4 fire damage and the target burns.',
      'À la place d’une attaque, lance-le à 6 m ou moins : sauvegarde de Dextérité, ou 1d4 dégâts de feu et la cible brûle.',
    ],
  ],
  antitoxin: [
    'Antitoxin',
    'Antidote',
    50 * GOLD,
    null,
    [
      'Bonus action: for 1 hour, advantage on saves against being poisoned.',
      'Action bonus : pendant 1 heure, avantage aux sauvegardes contre l’empoisonnement.',
    ],
  ],
  'holy-water': [
    'Holy water',
    '*Eau bénite, une fiole',
    25 * GOLD,
    0.5,
    [
      'In place of an attack, throw it within 20 ft. at a fiend or an undead: Dexterity save, or 2d8 radiant damage.',
      'À la place d’une attaque, lance-la à 6 m ou moins sur un fiélon ou un mort-vivant : sauvegarde de Dextérité, ou 2d8 dégâts radiants.',
    ],
  ],
  poison: [
    'Basic poison',
    'Poison simple',
    100 * GOLD,
    null,
    [
      'Bonus action: on a weapon or three pieces of ammunition, 1d4 more poison damage, for 1 minute.',
      'Action bonus : sur une arme ou trois munitions, 1d4 dégâts de poison de plus, pendant 1 minute.',
    ],
  ],
} as const satisfies Record<string, Line>;

const TOOLS = {
  alchemist: [
    'Alchemist’s supplies',
    'Matériel d’alchimiste',
    50 * GOLD,
    4,
    tool(INT, 'Identify a substance (DC 15).', 'Reconnaître une substance (DD 15).'),
  ],
  brewer: [
    'Brewer’s supplies',
    'Matériel de brasseur',
    20 * GOLD,
    4.5,
    tool(INT, 'Detect a poisoned drink (DC 15).', 'Repérer une boisson empoisonnée (DD 15).'),
  ],
  calligrapher: [
    'Calligrapher’s supplies',
    'Matériel de calligraphe',
    10 * GOLD,
    2.5,
    tool(DEX, 'Write a text hard to forge (DC 15).', 'Écrire un texte dur à imiter (DD 15).'),
  ],
  carpenter: [
    'Carpenter’s tools',
    'Outils de charpentier',
    8 * GOLD,
    3,
    tool(STR, 'Seal or open a door (DC 20).', 'Condamner ou ouvrir une porte (DD 20).'),
  ],
  cartographer: [
    'Cartographer’s tools',
    'Outils de cartographe',
    15 * GOLD,
    3,
    tool(WIS, 'Draw a map of a small area (DC 15).', 'Dessiner la carte d’un petit lieu (DD 15).'),
  ],
  cobbler: [
    'Cobbler’s tools',
    'Outils de cordonnier',
    5 * GOLD,
    2.5,
    tool(
      DEX,
      'Shoes that help with the next Acrobatics check (DC 10).',
      'Des chaussures qui aident au prochain test d’Acrobaties (DD 10).',
    ),
  ],
  cook: [
    'Cook’s utensils',
    'Ustensiles de cuisinier',
    GOLD,
    4,
    tool(
      WIS,
      'Detect spoiled or poisoned food (DC 15).',
      'Repérer un plat gâté ou empoisonné (DD 15).',
    ),
  ],
  glassblower: [
    'Glassblower’s tools',
    'Outils de souffleur de verre',
    30 * GOLD,
    2.5,
    tool(
      INT,
      'Tell what a glass object held today (DC 15).',
      'Dire ce qu’un objet en verre contenait aujourd’hui (DD 15).',
    ),
  ],
  jeweler: [
    'Jeweler’s tools',
    'Outils de joaillier',
    25 * GOLD,
    1,
    tool(INT, 'Tell what a gem is worth (DC 15).', 'Dire ce que vaut une gemme (DD 15).'),
  ],
  leatherworker: [
    'Leatherworker’s tools',
    'Outils de tanneur',
    5 * GOLD,
    2.5,
    tool(DEX, 'Decorate a leather object (DC 10).', 'Décorer un objet en cuir (DD 10).'),
  ],
  mason: [
    'Mason’s tools',
    'Outils de maçon',
    10 * GOLD,
    4,
    tool(
      STR,
      'Carve a symbol or a hole in stone (DC 10).',
      'Tailler un signe ou un trou dans la pierre (DD 10).',
    ),
  ],
  painter: [
    'Painter’s supplies',
    'Matériel de peintre',
    10 * GOLD,
    2.5,
    tool(WIS, 'Paint something you have seen (DC 10).', 'Peindre une chose que tu as vue (DD 10).'),
  ],
  potter: [
    'Potter’s tools',
    'Outils de potier',
    10 * GOLD,
    1.5,
    tool(
      INT,
      'Tell what a pot held today (DC 15).',
      'Dire ce qu’un pot contenait aujourd’hui (DD 15).',
    ),
  ],
  smith: [
    'Smith’s tools',
    'Outils de forgeron',
    20 * GOLD,
    4,
    tool(STR, 'Force a door or a chest open (DC 20).', 'Forcer une porte ou un coffre (DD 20).'),
  ],
  tinker: [
    'Tinker’s tools',
    'Outils de bricoleur',
    50 * GOLD,
    5,
    tool(
      DEX,
      'Put together a tiny object that lasts 1 minute (DC 20).',
      'Assembler un objet minuscule qui dure 1 minute (DD 20).',
    ),
  ],
  weaver: [
    'Weaver’s tools',
    'Outils de tisserand',
    GOLD,
    2.5,
    tool(DEX, 'Mend clothes (DC 10).', 'Repriser un vêtement (DD 10).'),
  ],
  woodcarver: [
    'Woodcarver’s tools',
    'Outils de sculpteur sur bois',
    GOLD,
    2.5,
    tool(DEX, 'Carve a pattern in wood (DC 10).', 'Graver un motif dans le bois (DD 10).'),
  ],
  disguise: [
    'Disguise kit',
    'Matériel de déguisement',
    25 * GOLD,
    1.5,
    tool(CHA, 'Put on makeup (DC 10).', 'Se grimer (DD 10).'),
  ],
  forgery: [
    'Forgery kit',
    'Matériel de faussaire',
    15 * GOLD,
    2.5,
    tool(
      DEX,
      'Copy a handwriting (DC 15) or a wax seal (DC 20).',
      'Imiter une écriture (DD 15) ou un sceau de cire (DD 20).',
    ),
  ],
  herbalism: [
    'Herbalism kit',
    'Matériel d’herboriste',
    5 * GOLD,
    1.5,
    tool(INT, 'Identify a plant (DC 10).', 'Reconnaître une plante (DD 10).'),
  ],
  navigator: [
    'Navigator’s tools',
    'Outils de navigateur',
    25 * GOLD,
    1,
    tool(WIS, 'Plot a course (DC 10).', 'Tracer une route (DD 10).'),
  ],
  poisoner: [
    'Poisoner’s kit',
    'Matériel d’empoisonneur',
    50 * GOLD,
    1,
    tool(INT, 'Detect a poisoned object (DC 10).', 'Repérer un objet empoisonné (DD 10).'),
  ],
  thieves: [
    'Thieves’ tools',
    'Outils de voleur',
    25 * GOLD,
    0.5,
    tool(
      DEX,
      'Pick a lock or disarm a trap (DC 15).',
      'Crocheter une serrure ou désarmer un piège (DD 15).',
    ),
  ],
  dice: ['Dice', 'Dés', SILVER, null],
  dragonchess: ['Dragonchess set', 'Jeu d’échecs draconiques', GOLD, null],
  cards: ['Playing cards', '*Cartes à jouer', 5 * SILVER, null],
  ante: ['Three-dragon ante set', 'Jeu des trois dragons', GOLD, null],
  bagpipes: ['Bagpipes', '*Cornemuse', 30 * GOLD, 3],
  drum: ['Drum', 'Tambour', 6 * GOLD, 1.5],
  dulcimer: ['Dulcimer', 'Tympanon', 25 * GOLD, 5],
  flute: ['Flute', '*Flûte', 2 * GOLD, 0.5],
  horn: ['Horn', 'Cor', 3 * GOLD, 1],
  lute: ['Lute', 'Luth', 35 * GOLD, 1],
  lyre: ['Lyre', '*Lyre', 30 * GOLD, 1],
  'pan-flute': ['Pan flute', '*Flûte de pan', 12 * GOLD, 1],
  shawm: ['Shawm', '*Chalemie', 2 * GOLD, 0.5],
  viol: ['Viol', '*Viole', 30 * GOLD, 0.5],
} as const satisfies Record<string, Line>;

const TRAVEL = {
  'sling-bullets': ['Sling bullets, a bag of 20', '*Balles de fronde, un sac de 20', 4, 0.75],
  backpack: ['Backpack', 'Sac à dos', 2 * GOLD, 2.5, ['Holds 30 lb.', 'Contient 15 kg.']],
  'ball-bearings': [
    'Ball bearings',
    '*Billes d’acier, un sac',
    GOLD,
    1,
    [
      'Spread over 10 ft.: whoever walks in makes a DC 10 Dexterity save, or falls.',
      'Répandues sur 3 m de côté : qui y entre fait une sauvegarde de Dextérité DD 10, ou tombe.',
    ],
  ],
  barrel: ['Barrel', 'Tonneau', 2 * GOLD, 35, ['Holds 40 gallons.', 'Contient 150 litres.']],
  basket: ['Basket', 'Panier', 4 * SILVER, 1, ['Holds 40 lb.', 'Contient 20 kg.']],
  bedroll: [
    'Bedroll',
    'Sac de couchage',
    GOLD,
    3.5,
    ['Protects from extreme cold.', 'Protège du grand froid.'],
  ],
  bell: ['Bell', '*Clochette', GOLD, null, ['Heard 60 ft. away.', 'S’entend à 18 m.']],
  blanket: [
    'Blanket',
    '*Couverture',
    5 * SILVER,
    1.5,
    ['Advantage against extreme cold.', 'Avantage contre le grand froid.'],
  ],
  tackle: [
    'Block and tackle',
    'Palan',
    GOLD,
    2.5,
    ['Lifts four times what you can lift.', 'Soulève quatre fois ce que tu peux soulever.'],
  ],
  book: [
    'Book',
    'Livre',
    25 * GOLD,
    2.5,
    [
      '+5 to Intelligence checks about what it covers.',
      '+5 aux tests d’Intelligence sur le sujet dont il parle.',
    ],
  ],
  bottle: ['Glass bottle', '*Bouteille en verre', 2 * GOLD, 1],
  bucket: ['Bucket', 'Seau', 5, 1],
  'burglar-pack': [
    'Burglar’s pack',
    'Paquetage de cambrioleur',
    16 * GOLD,
    21,
    [
      'Backpack, ball bearings, bell, 10 candles, crowbar, hooded lantern, 7 oil flasks, 5 rations, rope, tinderbox, waterskin.',
      'Sac à dos, billes, clochette, 10 bougies, pied-de-biche, lanterne à capote, 7 fioles d’huile, 5 rations, corde, briquet, outre.',
    ],
  ],
  caltrops: [
    'Caltrops',
    '*Chausse-trapes, un sac',
    GOLD,
    1,
    [
      'Spread over 5 ft.: DC 15 Dexterity save, or 1 damage and no more movement this turn.',
      'Répandues sur 1,50 m : sauvegarde de Dextérité DD 15, ou 1 dégât et plus de déplacement ce tour-ci.',
    ],
  ],
  candle: [
    'Candle',
    '*Bougie',
    1,
    null,
    ['Lights 5 ft. around for 1 hour.', 'Éclaire à 1,50 m pendant 1 heure.'],
  ],
  'bolt-case': [
    'Crossbow bolt case',
    'Étui à carreaux',
    GOLD,
    0.5,
    ['Holds 20 bolts.', 'Contient 20 carreaux.'],
  ],
  'map-case': [
    'Map or scroll case',
    'Étui à cartes',
    GOLD,
    0.5,
    ['Holds 10 sheets of paper.', 'Contient 10 feuilles.'],
  ],
  chain: [
    'Chain',
    '*Chaîne',
    5 * GOLD,
    5,
    [
      'To tie someone up: DC 18 to slip out, DC 20 to break it.',
      'Pour attacher : DD 18 pour s’en défaire, DD 20 pour la briser.',
    ],
  ],
  chest: ['Chest', 'Coffre', 5 * GOLD, 12.5],
  climber: [
    'Climber’s kit',
    'Matériel d’escalade',
    25 * GOLD,
    6,
    [
      'Anchored, you can’t fall more than 25 ft.',
      'Une fois ancré, tu ne peux pas tomber de plus de 7,50 m.',
    ],
  ],
  'fine-clothes': ['Fine clothes', 'Beaux habits', 15 * GOLD, 3],
  clothes: ['Traveler’s clothes', 'Habits de voyage', 2 * GOLD, 2],
  components: [
    'Component pouch',
    '*Sacoche à composants',
    25 * GOLD,
    1,
    ['Holds the components of your spells.', 'Contient les composants de tes sorts.'],
  ],
  costume: [
    'Costume',
    'Costume',
    5 * GOLD,
    2,
    [
      'Advantage to pass for who it represents.',
      'Avantage pour se faire passer pour ce qu’il représente.',
    ],
  ],
  crowbar: [
    'Crowbar',
    'Pied-de-biche',
    2 * GOLD,
    2.5,
    [
      'Advantage on Strength checks where it gives leverage.',
      'Avantage aux tests de Force où il fait levier.',
    ],
  ],
  'diplomat-pack': [
    'Diplomat’s pack',
    'Paquetage de diplomate',
    39 * GOLD,
    19.5,
    [
      'Chest, fine clothes, ink, 5 pens, lamp, 2 map cases, 4 oil flasks, 5 sheets of paper, 5 of parchment, perfume, tinderbox.',
      'Coffre, beaux habits, encre, 5 plumes, lampe, 2 étuis à cartes, 4 fioles d’huile, 5 feuilles de papier, 5 de parchemin, parfum, briquet.',
    ],
  ],
  'dungeoneer-pack': [
    'Dungeoneer’s pack',
    'Paquetage d’exploration souterraine',
    12 * GOLD,
    27.5,
    [
      'Backpack, caltrops, crowbar, 2 oil flasks, 10 rations, rope, tinderbox, 10 torches, waterskin.',
      'Sac à dos, chausse-trapes, pied-de-biche, 2 fioles d’huile, 10 rations, corde, briquet, 10 torches, outre.',
    ],
  ],
  'entertainer-pack': [
    'Entertainer’s pack',
    'Paquetage d’artiste',
    40 * GOLD,
    29.25,
    [
      'Backpack, bedroll, bell, bullseye lantern, 3 costumes, mirror, 8 oil flasks, 9 rations, tinderbox, waterskin.',
      'Sac à dos, sac de couchage, clochette, lanterne sourde, 3 costumes, miroir, 8 fioles d’huile, 9 rations, briquet, outre.',
    ],
  ],
  'explorer-pack': [
    'Explorer’s pack',
    'Paquetage d’explorateur',
    10 * GOLD,
    27.5,
    [
      'Backpack, bedroll, 2 oil flasks, 10 rations, rope, tinderbox, 10 torches, waterskin.',
      'Sac à dos, sac de couchage, 2 fioles d’huile, 10 rations, corde, briquet, 10 torches, outre.',
    ],
  ],
  flask: ['Flask', 'Flacon', 2, 0.5],
  'grappling-hook': [
    'Grappling hook',
    'Grappin',
    2 * GOLD,
    2,
    [
      'Thrown within 50 ft., catches on a DC 13 Acrobatics check.',
      'Lancé à 15 m au plus, il s’accroche avec un test d’Acrobaties DD 13.',
    ],
  ],
  'healer-kit': [
    'Healer’s kit',
    '*Trousse de soins',
    5 * GOLD,
    1.5,
    [
      'Ten uses: stabilizes someone at 0 hit points, without a check.',
      'Dix utilisations : stabilise quelqu’un à 0 point de vie, sans test.',
    ],
  ],
  'hunting-trap': [
    'Hunting trap',
    'Piège à mâchoires',
    5 * GOLD,
    12.5,
    [
      'DC 13 Dexterity save, or 1d4 damage and caught until a DC 13 Athletics check.',
      'Sauvegarde de Dextérité DD 13, ou 1d4 dégâts et pris au piège jusqu’à un test d’Athlétisme DD 13.',
    ],
  ],
  ink: ['Ink', '*Encre, une fiole', 10 * GOLD, null],
  pen: ['Ink pen', '*Plume à écrire', 2, null],
  jug: ['Jug', '*Cruche', 2, 2],
  ladder: ['Ladder', '*Échelle, 3 mètres', SILVER, 12.5],
  lamp: [
    'Lamp',
    '*Lampe',
    5 * SILVER,
    0.5,
    ['Lights 15 ft. around, with oil.', 'Éclaire à 4,50 m, avec de l’huile.'],
  ],
  bullseye: [
    'Bullseye lantern',
    '*Lanterne sourde',
    10 * GOLD,
    1,
    ['Lights a 60 ft. cone, with oil.', 'Éclaire dans un cône de 18 m, avec de l’huile.'],
  ],
  hooded: [
    'Hooded lantern',
    '*Lanterne à capote',
    5 * GOLD,
    1,
    [
      'Lights 30 ft. around, with oil; hooded, 5 ft.',
      'Éclaire à 9 m, avec de l’huile ; capote baissée, à 1,50 m.',
    ],
  ],
  lock: [
    'Lock',
    'Cadenas',
    10 * GOLD,
    0.5,
    [
      'With its key. To pick it: thieves’ tools, DC 15.',
      'Avec sa clé. Pour le crocheter : outils de voleur, DD 15.',
    ],
  ],
  'magnifying-glass': [
    'Magnifying glass',
    '*Loupe',
    100 * GOLD,
    null,
    [
      'Advantage to inspect a detailed object.',
      'Avantage pour examiner un objet plein de détails.',
    ],
  ],
  manacles: [
    'Manacles',
    '*Menottes',
    2 * GOLD,
    3,
    ['DC 20 to slip out, DC 25 to break them.', 'DD 20 pour s’en défaire, DD 25 pour les briser.'],
  ],
  map: [
    'Map',
    '*Carte',
    GOLD,
    null,
    ['+5 to find your way there.', '+5 pour t’orienter dans ce lieu.'],
  ],
  mirror: ['Mirror', 'Miroir', 5 * GOLD, 0.25],
  net: [
    'Net',
    'Filet',
    GOLD,
    1.5,
    [
      'In place of an attack, within 15 ft.: Dexterity save, or restrained until a DC 10 Athletics check.',
      'À la place d’une attaque, à 4,50 m ou moins : sauvegarde de Dextérité, ou entravé jusqu’à un test d’Athlétisme DD 10.',
    ],
  ],
  oil: [
    'Oil, a flask',
    '*Huile, une fiole',
    SILVER,
    0.5,
    [
      '6 hours of light in a lamp. Thrown, 5 more fire damage to whoever is covered in it.',
      '6 heures de lumière dans une lampe. Lancée, 5 dégâts de feu de plus à qui en est couvert.',
    ],
  ],
  paper: ['Paper, a sheet', 'Papier, une feuille', 2 * SILVER, null],
  parchment: ['Parchment, a sheet', 'Parchemin, une feuille', SILVER, null],
  perfume: [
    'Perfume',
    'Parfum',
    5 * GOLD,
    null,
    [
      'For 1 hour, advantage to persuade someone close.',
      'Pendant 1 heure, avantage pour persuader quelqu’un de proche.',
    ],
  ],
  pole: ['Pole', '*Perche, 3 mètres', 5, 3.5],
  pot: ['Iron pot', '*Marmite en fer', 2 * GOLD, 5],
  pouch: ['Pouch', '*Sacoche', 5 * SILVER, 0.5],
  'priest-pack': [
    'Priest’s pack',
    'Paquetage d’ecclésiastique',
    33 * GOLD,
    14.5,
    [
      'Backpack, blanket, holy water, lamp, 7 rations, robe, tinderbox.',
      'Sac à dos, couverture, eau bénite, lampe, 7 rations, robe, briquet.',
    ],
  ],
  quiver: ['Quiver', 'Carquois', GOLD, 0.5, ['Holds 20 arrows.', 'Contient 20 flèches.']],
  ram: [
    'Portable ram',
    'Bélier portatif',
    4 * GOLD,
    17.5,
    [
      '+4 to break down a door, with advantage for two.',
      '+4 pour enfoncer une porte, avec avantage à deux.',
    ],
  ],
  ration: ['Ration, one day', '*Ration, un jour', 5 * SILVER, 1],
  robe: ['Robe', '*Robe', GOLD, 2],
  rope: [
    'Rope, 50 feet',
    '*Corde, 15 mètres',
    GOLD,
    2.5,
    [
      'To tie someone up: DC 15 to slip out, DC 20 to break it.',
      'Pour attacher : DD 15 pour s’en défaire, DD 20 pour la rompre.',
    ],
  ],
  sack: ['Sack', 'Sac', 1, 0.25, ['Holds 30 lb.', 'Contient 15 kg.']],
  'scholar-pack': [
    'Scholar’s pack',
    'Paquetage d’érudit',
    40 * GOLD,
    11,
    [
      'Backpack, book, ink, pen, lamp, 10 oil flasks, 10 sheets of parchment, tinderbox.',
      'Sac à dos, livre, encre, plume, lampe, 10 fioles d’huile, 10 feuilles de parchemin, briquet.',
    ],
  ],
  shovel: [
    'Shovel',
    '*Pelle',
    2 * GOLD,
    2.5,
    ['Digs a 5 ft. hole in 1 hour.', 'Creuse un trou de 1,50 m de côté en 1 heure.'],
  ],
  whistle: ['Signal whistle', 'Sifflet', 5, null, ['Heard 600 ft. away.', 'S’entend à 180 m.']],
  spikes: [
    'Iron spikes, ten',
    '*Pointes en fer, dix',
    GOLD,
    2.5,
    ['To jam a door or to tie a rope.', 'Pour bloquer une porte ou attacher une corde.'],
  ],
  spyglass: ['Spyglass', '*Longue-vue', 1000 * GOLD, 0.5],
  string: ['String, 10 feet', '*Ficelle, 3 mètres', SILVER, null],
  tent: ['Tent, for two', '*Tente, deux places', 2 * GOLD, 10],
  tinderbox: [
    'Tinderbox',
    'Briquet',
    5 * SILVER,
    0.5,
    [
      'Lights a torch or a lamp as a bonus action.',
      'Allume une torche ou une lampe en action bonus.',
    ],
  ],
  torch: [
    'Torch',
    '*Torche',
    1,
    0.5,
    ['Lights 20 ft. around for 1 hour.', 'Éclaire à 6 m pendant 1 heure.'],
  ],
  vial: ['Vial', '*Fiole vide', GOLD, null],
  waterskin: ['Waterskin', '*Outre', 2 * SILVER, 2.5, ['Holds 4 pints.', 'Contient 2 litres.']],
  'holy-symbol': ['Holy symbol', 'Symbole sacré', 5 * GOLD, 0.5],
  'arcane-crystal': ['Arcane focus (crystal)', 'Focaliseur arcanique (cristal)', 10 * GOLD, 0.5],
  'arcane-orb': ['Arcane focus (orb)', 'Focaliseur arcanique (orbe)', 20 * GOLD, 1.5],
  'arcane-rod': ['Arcane focus (rod)', 'Focaliseur arcanique (sceptre)', 10 * GOLD, 1],
  'arcane-staff': ['Arcane focus (quarterstaff)', 'Focaliseur arcanique (bâton)', 5 * GOLD, 2],
  'arcane-wand': ['Arcane focus (wand)', 'Focaliseur arcanique (baguette)', 10 * GOLD, 0.5],
  mistletoe: ['Druidic focus (mistletoe)', 'Focaliseur druidique (gui)', GOLD, null],
  'druid-staff': ['Druidic focus (quarterstaff)', 'Focaliseur druidique (bâton)', 5 * GOLD, 2],
  'druid-wand': [
    'Druidic focus (yew wand)',
    'Focaliseur druidique (baguette d’if)',
    10 * GOLD,
    0.5,
  ],
} as const satisfies Record<string, Line>;

export type WeaponKey = keyof typeof WEAPONS;
export type AmmunitionKey = keyof typeof AMMUNITION;
export type ArmorKey = keyof typeof ARMORS;
/** What a magic weapon or armor can be made from. */
export type BaseKey = WeaponKey | AmmunitionKey | ArmorKey;
export type GearKey = BaseKey | keyof typeof FLUIDS | keyof typeof TOOLS | keyof typeof TRAVEL;

/** Opens a group of lines into full objects. */
function open(lines: Record<string, Line>, kind: Gear['kind']): Gear[] {
  return Object.entries(lines).map(([key, [en, fr, price, weight, about]]) => ({
    key,
    name: [en, fr.replace('*', '')],
    kind,
    feminine: fr.startsWith('*'),
    price,
    weight,
    about: about ?? ['', ''],
  }));
}

/**
 * The ordinary objects of the free rules, with their prices: weapons, armor, tools and what one travels with.
 * Shortened from the System Reference Document 5.2.1 (CC-BY-4.0).
 */
export const GEAR: readonly Gear[] = [
  ...open(WEAPONS, 'weapon'),
  ...open(AMMUNITION, 'weapon'),
  ...open(ARMORS, 'armor'),
  ...open(FLUIDS, 'potion'),
  ...open(TOOLS, 'plain'),
  ...open(TRAVEL, 'plain'),
];
const BY_KEY = new Map(GEAR.map((gear) => [gear.key, gear]));

/** Finds an ordinary object by its key. */
export function gearOf(key: GearKey): Gear {
  return BY_KEY.get(key)!;
}

/** Writes a name without its accents, its capitals, nor the plural of its words: « Épées longues » is « epee longue ». */
function singular(name: string): string {
  return plain(name.trim()).replace(/(?<=\p{L}{3})[sx](?!\p{L})/gu, '');
}

/**
 * Finds an ordinary object by its name, first in the language of the reader, then in the other one: « cordes » is enough
 * for « Corde, 15 mètres ».
 */
export function gearNamed(typed: string, language: 'en' | 'fr'): Gear | null {
  const name = singular(typed);
  if (!name) return null;
  for (const at of language === 'en' ? [0, 1] : [1, 0]) {
    const said = GEAR.map((gear) => ({ gear, known: singular(gear.name[at]!) }));
    const found =
      said.find(({ known }) => known === name) ??
      said.find(({ known }) => known.split(',')[0] === name);
    if (found) return found.gear;
  }
  return null;
}
