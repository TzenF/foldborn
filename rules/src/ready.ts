import {
  type Armor,
  CHOICE_KINDS,
  type Caster,
  type Choice,
  type ChoiceKind,
  EMPTY_CHOICE,
  type Gain,
  type Lineages,
  type Weapon,
} from './choices.ts';
import type { Both } from './both.ts';
import { CAST_WITH, LINEAGES, type ReadyLineages } from './ready-lineages.ts';
import { ROLES } from './ready-roles.ts';
import { type Ability, SKILL_NAMES, type Skill } from './sheet.ts';

/** The level, the name and the text of what a character receives. */
export type ReadyGain = readonly [level: number, name: Both, text: Both];

interface ReadyChoice {
  readonly name: Both;
  readonly about: Both;
  readonly gains: readonly ReadyGain[];
  readonly skillCount?: number;
  readonly skills?: readonly Skill[] | 'any';
  readonly toughness?: number;
}

export interface ReadyRole extends ReadyChoice {
  readonly hitDie: number;
  readonly saves: readonly Ability[];
  readonly weapons: Both;
  readonly armor: Both;
  readonly tools?: Both;
  readonly scores: readonly [number, number, number, number, number, number];
  readonly casting: Caster | null;
  readonly wears: { readonly base: number; readonly dex: number; readonly plus?: Ability };
  readonly kit: {
    readonly items: readonly (readonly [quantity: number, en: string, fr: string])[];
    readonly attacks: readonly WeaponKey[];
    readonly gold: number;
  };
}

interface ReadySpecies extends ReadyChoice {
  readonly size: Both;
  readonly speed: Both;
}

interface ReadySubclass extends ReadyChoice {
  readonly of: keyof typeof ROLES;
}

interface ReadyBackground extends ReadyChoice {
  readonly abilities: readonly Ability[];
  readonly feat: Both;
  readonly tools: Both;
  readonly given: readonly Skill[];
  readonly items: readonly (readonly [quantity: number, en: string, fr: string])[];
  readonly gold: number;
}

const SMALL: Both = ['Small', 'Petite'];
const MEDIUM: Both = ['Medium', 'Moyenne'];
const NORMAL: Both = ['30 ft.', '9 m'];
const CLOSE: Both = ['5 ft.', '1,50 m'];
const BLUNT: Both = ['bludgeoning', 'contondants'];
const SHARP: Both = ['slashing', 'tranchants'];
const POINTED: Both = ['piercing', 'perforants'];

/** Says how far a weapon goes, and until where with disadvantage. */
function reach(feet: number, most: number, thrown = false): { range?: Both; note: Both } {
  /** Turns feet into metres, the way the French books do. */
  const metres = (distance: number) => `${(distance * 3) / 10}`;
  return thrown
    ? {
        note: [
          `Thrown: ${feet} ft., up to ${most} ft. with disadvantage`,
          `Lancée : ${metres(feet)} m, jusqu’à ${metres(most)} m avec désavantage`,
        ],
      }
    : {
        range: [`${feet} ft.`, `${metres(feet)} m`],
        note: [`Up to ${most} ft. with disadvantage`, `Jusqu’à ${metres(most)} m avec désavantage`],
      };
}

interface ReadyWeapon {
  readonly name: Both;
  readonly dice: string;
  readonly type: Both;
  readonly ability: Weapon['ability'];
  readonly range?: Both;
  readonly note?: Both;
}

/** The weapons of the starting equipment. */
const WEAPONS = {
  dagger: {
    name: ['Dagger', 'Dague'],
    dice: '1d4',
    type: POINTED,
    ability: 'best',
    ...reach(20, 60, true),
  },
  flail: { name: ['Flail', 'Fléau'], dice: '1d8', type: BLUNT, ability: 'str' },
  fist: { name: ['Unarmed strike', 'Mains nues'], dice: '1d6', type: BLUNT, ability: 'dex' },
  greataxe: { name: ['Greataxe', 'Grande hache'], dice: '1d12', type: SHARP, ability: 'str' },
  greatsword: {
    name: ['Greatsword', 'Épée à deux mains'],
    dice: '2d6',
    type: SHARP,
    ability: 'str',
  },
  handaxe: {
    name: ['Handaxe', 'Hachette'],
    dice: '1d6',
    type: SHARP,
    ability: 'str',
    ...reach(20, 60, true),
  },
  javelin: {
    name: ['Javelin', 'Javeline'],
    dice: '1d6',
    type: POINTED,
    ability: 'str',
    ...reach(30, 120, true),
  },
  longbow: {
    name: ['Longbow', 'Arc long'],
    dice: '1d8',
    type: POINTED,
    ability: 'dex',
    ...reach(150, 600),
  },
  longsword: { name: ['Longsword', 'Épée longue'], dice: '1d8', type: SHARP, ability: 'str' },
  mace: { name: ['Mace', 'Masse d’armes'], dice: '1d6', type: BLUNT, ability: 'str' },
  monkSpear: {
    name: ['Spear', 'Lance'],
    dice: '1d6',
    type: POINTED,
    ability: 'best',
    ...reach(20, 60, true),
  },
  quarterstaff: { name: ['Quarterstaff', 'Bâton'], dice: '1d6', type: BLUNT, ability: 'str' },
  scimitar: { name: ['Scimitar', 'Cimeterre'], dice: '1d6', type: SHARP, ability: 'best' },
  shortbow: {
    name: ['Shortbow', 'Arc court'],
    dice: '1d6',
    type: POINTED,
    ability: 'dex',
    ...reach(80, 320),
  },
  shortsword: { name: ['Shortsword', 'Épée courte'], dice: '1d6', type: POINTED, ability: 'best' },
  sickle: { name: ['Sickle', 'Serpe'], dice: '1d4', type: SHARP, ability: 'str' },
  spear: {
    name: ['Spear', 'Lance'],
    dice: '1d6',
    type: POINTED,
    ability: 'str',
    ...reach(20, 60, true),
  },
} as const satisfies Record<string, ReadyWeapon>;
export type WeaponKey = keyof typeof WEAPONS;

const DARK: Both = ['Darkvision', 'Vision dans le noir'];
/** Sees in the dark, near or far. */
function dark(far = false): ReadyGain {
  return [1, DARK, far ? ['Within 120 ft.', 'À 36 m.'] : ['Within 60 ft.', 'À 18 m.']];
}

/** The nine species of the free rules. Shortened from the System Reference Document 5.2.1 (CC-BY-4.0). */
const SPECIES = {
  dragonborn: {
    name: ['Dragonborn', 'Drakéide'],
    about: [
      'A descendant of dragons, with their breath.',
      'Descend des dragons, et en a le souffle.',
    ],
    size: MEDIUM,
    speed: NORMAL,
    gains: [
      [
        1,
        ['Draconic Ancestry', 'Ascendance draconique'],
        [
          'Choose your dragon. Black or copper: acid. Blue or bronze: lightning. Brass, gold or red: fire. Green: poison. Silver or white: cold. You resist this damage.',
          'Choisis ton dragon. Noir ou cuivre : acide. Bleu ou bronze : foudre. Airain, or ou rouge : feu. Vert : poison. Argent ou blanc : froid. Tu résistes à ces dégâts.',
        ],
      ],
      [
        1,
        ['Breath Weapon', 'Souffle'],
        [
          'In place of an attack: a 15 ft. cone or a 30 ft. line, 1d10 damage of your dragon (2d10 at level 5, 3d10 at 11, 4d10 at 17), half on a Dexterity save (DC 8 + Constitution + proficiency). As many times as your proficiency bonus per long rest.',
          'À la place d’une attaque : un cône de 4,50 m ou une ligne de 9 m, 1d10 dégâts de ton dragon (2d10 au niveau 5, 3d10 au 11, 4d10 au 17), la moitié si la sauvegarde de Dextérité est réussie (DD 8 + Constitution + maîtrise). Autant de fois que ton bonus de maîtrise par repos long.',
        ],
      ],
      dark(),
      [
        5,
        ['Draconic Flight', 'Vol draconique'],
        [
          'Bonus action, once per long rest: fly at your speed for 10 minutes.',
          'Action bonus, une fois par repos long : vole à ta vitesse pendant 10 minutes.',
        ],
      ],
    ],
  },
  dwarf: {
    name: ['Dwarf', 'Nain'],
    about: ['Sturdy, at home under the stone.', 'Solide, chez lui sous la pierre.'],
    size: MEDIUM,
    speed: NORMAL,
    toughness: 1,
    gains: [
      dark(true),
      [
        1,
        ['Dwarven Resilience', 'Résistance naine'],
        [
          'You resist poison damage and have advantage on saves against being poisoned.',
          'Tu résistes aux dégâts de poison et as l’avantage aux sauvegardes contre l’empoisonnement.',
        ],
      ],
      [
        1,
        ['Dwarven Toughness', 'Ténacité naine'],
        ['One more hit point per level.', 'Un point de vie de plus par niveau.'],
      ],
      [
        1,
        ['Stonecunning', 'Connaissance de la pierre'],
        [
          'Bonus action, touching stone: feel vibrations within 60 ft. for 10 minutes. As many times as your proficiency bonus per long rest.',
          'Action bonus, au contact de la pierre : sens les vibrations à 18 m pendant 10 minutes. Autant de fois que ton bonus de maîtrise par repos long.',
        ],
      ],
    ],
  },
  elf: {
    name: ['Elf', 'Elfe'],
    about: [
      'Graceful, close to magic, and never asleep.',
      'Gracieux, proche de la magie, et ne dort jamais.',
    ],
    size: MEDIUM,
    speed: NORMAL,
    skillCount: 1,
    skills: ['insight', 'perception', 'survival'],
    gains: [
      dark(),
      [
        1,
        ['Elven Lineage', 'Lignage elfique'],
        [
          'Choose. Drow: darkvision 120 ft., Dancing Lights, then Faerie Fire at level 3 and Darkness at 5. High elf: Prestidigitation (or another wizard cantrip), Detect Magic, Misty Step. Wood elf: speed 35 ft., Druidcraft, Longstrider, Pass without Trace. Each spell is free once per long rest.',
          'Choisis. Drow : vision dans le noir à 36 m, Lumières dansantes, puis Lueurs féeriques au niveau 3 et Ténèbres au 5. Haut-elfe : Prestidigitation (ou un autre tour de magicien), Détection de la magie, Pas brumeux. Elfe sylvestre : vitesse 10,50 m, Druidisme, Grande foulée, Passage sans trace. Chaque sort est gratuit une fois par repos long.',
        ],
      ],
      [
        1,
        ['Fey Ancestry', 'Ascendance féerique'],
        [
          'Advantage on saves against being charmed.',
          'Avantage aux sauvegardes contre les charmes.',
        ],
      ],
      [
        1,
        ['Trance', 'Transe'],
        [
          'You do not sleep, magic cannot make you, and 4 hours are enough for a long rest.',
          'Tu ne dors pas, la magie ne peut pas t’endormir, et 4 heures suffisent pour un repos long.',
        ],
      ],
    ],
  },
  gnome: {
    name: ['Gnome', 'Gnome'],
    about: ['Small, clever and hard to fool.', 'Petit, malin et difficile à tromper.'],
    size: SMALL,
    speed: NORMAL,
    gains: [
      dark(),
      [
        1,
        ['Gnomish Cunning', 'Ruse gnome'],
        [
          'Advantage on Intelligence, Wisdom and Charisma saves.',
          'Avantage aux sauvegardes d’Intelligence, de Sagesse et de Charisme.',
        ],
      ],
      [
        1,
        ['Gnomish Lineage', 'Lignage gnome'],
        [
          'Choose. Forest gnome: Minor Illusion, and Speak with Animals free as many times as your proficiency bonus per long rest. Rock gnome: Mending, Prestidigitation, and up to three small clockwork devices that last 8 hours.',
          'Choisis. Gnome des forêts : Illusion mineure, et Communication avec les animaux gratuit autant de fois que ton bonus de maîtrise par repos long. Gnome des roches : Réparation, Prestidigitation, et jusqu’à trois petits mécanismes qui durent 8 heures.',
        ],
      ],
    ],
  },
  goliath: {
    name: ['Goliath', 'Goliath'],
    about: ['A distant child of the giants.', 'Lointain descendant des géants.'],
    size: MEDIUM,
    speed: ['35 ft.', '10,50 m'],
    gains: [
      [
        1,
        ['Giant Ancestry', 'Ascendance de géant'],
        [
          'Choose, as many times as your proficiency bonus per long rest. Cloud: teleport 30 ft. as a bonus action. Fire: +1d10 fire on a hit. Frost: +1d6 cold and −10 ft. of speed. Hill: knock a Large or smaller target down. Stone: reaction, 1d12 + Constitution less damage. Storm: reaction, 1d8 thunder within 60 ft.',
          'Choisis, autant de fois que ton bonus de maîtrise par repos long. Nuages : téléporte-toi de 9 m par une action bonus. Feu : +1d10 de feu quand tu touches. Givre : +1d6 de froid et −3 m de vitesse. Collines : fais tomber une cible Grande au plus. Pierre : réaction, 1d12 + Constitution dégâts en moins. Tempêtes : réaction, 1d8 de tonnerre à 18 m.',
        ],
      ],
      [
        1,
        ['Powerful Build', 'Forte carrure'],
        [
          'Advantage to escape a grapple; you carry like someone one size larger.',
          'Avantage pour te libérer d’une prise ; tu portes comme quelqu’un d’une taille au-dessus.',
        ],
      ],
      [
        5,
        ['Large Form', 'Grande forme'],
        [
          'Bonus action, once per long rest: Large for 10 minutes, advantage on Strength checks, +10 ft. of speed.',
          'Action bonus, une fois par repos long : taille Grande pendant 10 minutes, avantage aux tests de Force, +3 m de vitesse.',
        ],
      ],
    ],
  },
  halfling: {
    name: ['Halfling', 'Halfelin'],
    about: ['Small, brave and lucky.', 'Petit, brave et chanceux.'],
    size: SMALL,
    speed: NORMAL,
    gains: [
      [
        1,
        ['Brave', 'Bravoure'],
        [
          'Advantage on saves against being frightened.',
          'Avantage aux sauvegardes contre la peur.',
        ],
      ],
      [
        1,
        ['Halfling Nimbleness', 'Agilité halfeline'],
        [
          'Move through the space of larger creatures, without stopping there.',
          'Passe par la case des créatures plus grandes, sans t’y arrêter.',
        ],
      ],
      [1, ['Luck', 'Chance'], ['Reroll the 1s of your d20.', 'Relance les 1 de tes d20.']],
      [
        1,
        ['Naturally Stealthy', 'Discrétion naturelle'],
        ['Hide behind any larger creature.', 'Cache-toi derrière toute créature plus grande.'],
      ],
    ],
  },
  human: {
    name: ['Human', 'Humain'],
    about: [
      'Good at everything, with one more skill and one more feat. Can also be Small.',
      'Doué pour tout, avec une compétence et un don de plus. Peut aussi être de taille Petite.',
    ],
    size: MEDIUM,
    speed: NORMAL,
    skillCount: 1,
    skills: 'any',
    gains: [
      [
        1,
        ['Resourceful', 'Débrouillard'],
        [
          'Heroic inspiration after each long rest.',
          'L’inspiration héroïque après chaque repos long.',
        ],
      ],
      [
        1,
        ['Versatile', 'Polyvalent'],
        [
          'One origin feat: Alert, Magic Initiate, Savage Attacker, or Skilled (three skills or tools).',
          'Un don d’origine : Vigilant, Initié à la magie, Attaquant sauvage, ou Doué (trois compétences ou outils).',
        ],
      ],
    ],
  },
  orc: {
    name: ['Orc', 'Orc'],
    about: [
      'Strong, quick to charge, and stands up again.',
      'Robuste, prompt à charger, et se relève toujours.',
    ],
    size: MEDIUM,
    speed: NORMAL,
    gains: [
      [
        1,
        ['Adrenaline Rush', 'Poussée d’adrénaline'],
        [
          'Dash as a bonus action and gain your proficiency bonus in temporary hit points. As many times as your proficiency bonus, back after any rest.',
          'Fonce par une action bonus et gagne ton bonus de maîtrise en points de vie temporaires. Autant de fois que ton bonus de maîtrise, rendu par tout repos.',
        ],
      ],
      dark(true),
      [
        1,
        ['Relentless Endurance', 'Endurance implacable'],
        [
          'Once per long rest, stay at 1 hit point instead of falling to 0.',
          'Une fois par repos long, reste à 1 point de vie au lieu de tomber à 0.',
        ],
      ],
    ],
  },
  tiefling: {
    name: ['Tiefling', 'Tieffelin'],
    about: [
      'Marked by an ancestor from the lower planes. Can also be Small.',
      'Porte la marque d’un ancêtre des plans inférieurs. Peut aussi être de taille Petite.',
    ],
    size: MEDIUM,
    speed: NORMAL,
    gains: [
      dark(),
      [
        1,
        ['Fiendish Legacy', 'Héritage fiélon'],
        [
          'Choose. Abyssal: resist poison, Poison Spray, then Ray of Sickness at level 3 and Hold Person at 5. Chthonic: resist necrotic, Chill Touch, False Life, Ray of Enfeeblement. Infernal: resist fire, Fire Bolt, Hellish Rebuke, Darkness. Each spell is free once per long rest.',
          'Choisis. Abyssal : résiste au poison, Bouffée de poison, puis Rayon empoisonné au niveau 3 et Immobilisation de personne au 5. Chthonien : résiste au nécrotique, Contact glacial, Simulacre de vie, Rayon affaiblissant. Infernal : résiste au feu, Trait de feu, Représailles infernales, Ténèbres. Chaque sort est gratuit une fois par repos long.',
        ],
      ],
      [
        1,
        ['Otherworldly Presence', 'Présence d’outre-monde'],
        ['You know Thaumaturgy.', 'Tu connais Thaumaturgie.'],
      ],
    ],
  },
} as const satisfies Record<string, ReadySpecies>;

/** The spells a subclass always has ready. */
function always(name: Both, text: Both): ReadyGain {
  return [3, name, text];
}

/** The twelve subclasses of the free rules. Shortened from the System Reference Document 5.2.1 (CC-BY-4.0). */
const SUBCLASSES = {
  berserker: {
    name: ['Path of the Berserker', 'Voie du Berserker'],
    of: 'barbarian',
    about: ['All in the fury of the blows.', 'Tout dans la fureur des coups.'],
    gains: [
      [
        3,
        ['Frenzy', 'Frénésie'],
        [
          'A reckless attack in a rage: the first target hit with Strength takes as many d6 as your rage damage.',
          'Une attaque téméraire en rage : la première cible touchée avec la Force subit autant de d6 que tes dégâts de rage.',
        ],
      ],
      [
        6,
        ['Mindless Rage', 'Rage aveugle'],
        [
          'In a rage, you cannot be charmed or frightened.',
          'En rage, tu ne peux être ni charmé ni effrayé.',
        ],
      ],
      [
        10,
        ['Retaliation', 'Représailles'],
        [
          'Reaction: strike back in melee at who hurts you within 5 ft.',
          'Réaction : frappe au corps à corps qui te blesse à 1,50 m.',
        ],
      ],
      [
        14,
        ['Intimidating Presence', 'Présence intimidante'],
        [
          'Bonus action, once per long rest or for a rage: within 30 ft., Wisdom save (DC 8 + Strength + proficiency) or frightened for 1 minute.',
          'Action bonus, une fois par repos long ou contre une rage : à 9 m, sauvegarde de Sagesse (DD 8 + Force + maîtrise) ou effrayé 1 minute.',
        ],
      ],
    ],
  },
  lore: {
    name: ['College of Lore', 'Collège du Savoir'],
    of: 'bard',
    about: ['Knows a bit of everything, and mocks well.', 'Sait un peu de tout, et se moque bien.'],
    gains: [
      [
        3,
        ['Bonus Proficiencies', 'Maîtrises supplémentaires'],
        ['Three more skills of your choice.', 'Trois compétences de plus au choix.'],
      ],
      [
        3,
        ['Cutting Words', 'Mots cinglants'],
        [
          'Reaction, for an inspiration: take its die off a damage roll, a check or an attack within 60 ft.',
          'Réaction, contre une inspiration : retire son dé à des dégâts, un test ou une attaque à 18 m.',
        ],
      ],
      [
        6,
        ['Magical Discoveries', 'Découvertes magiques'],
        [
          'Two spells of the cleric, druid or wizard lists, always prepared.',
          'Deux sorts des listes de clerc, de druide ou de magicien, toujours préparés.',
        ],
      ],
      [
        14,
        ['Peerless Skill', 'Talent sans égal'],
        [
          'Add an inspiration die to your failed check or attack; it is not spent if you still fail.',
          'Ajoute un dé d’inspiration à ton test ou ton attaque ratés ; il n’est pas perdu si tu rates encore.',
        ],
      ],
    ],
  },
  life: {
    name: ['Life Domain', 'Domaine de la Vie'],
    of: 'cleric',
    about: ['The best healer there is.', 'Le meilleur soigneur qui soit.'],
    gains: [
      [
        3,
        ['Disciple of Life', 'Disciple de la vie'],
        [
          'Your healing spells give back 2 + the level of the slot more.',
          'Tes sorts de soin rendent 2 + le niveau de l’emplacement en plus.',
        ],
      ],
      always(
        ['Life Domain Spells', 'Sorts du domaine de la Vie'],
        [
          'Always prepared: Aid, Bless, Cure Wounds, Lesser Restoration. At level 5: Mass Healing Word, Revivify. At 7: Aura of Life, Death Ward. At 9: Greater Restoration, Mass Cure Wounds.',
          'Toujours préparés : Aide, Bénédiction, Soins, Restauration inférieure. Au niveau 5 : Mot de guérison de groupe, Retour à la vie. Au 7 : Aura de vie, Protection contre la mort. Au 9 : Restauration supérieure, Soins de groupe.',
        ],
      ),
      [
        3,
        ['Preserve Life', 'Préservation de la vie'],
        [
          'For a channel divinity, share five times your level in hit points between those below half within 30 ft., up to half of their maximum.',
          'Contre un conduit divin, partage cinq fois ton niveau en points de vie entre ceux qui sont sous la moitié, à 9 m, jusqu’à la moitié de leur maximum.',
        ],
      ],
      [
        6,
        ['Blessed Healer', 'Guérisseur béni'],
        [
          'Healing someone else with a slot gives you back 2 + its level.',
          'Soigner quelqu’un d’autre avec un emplacement te rend 2 + son niveau.',
        ],
      ],
      [
        17,
        ['Supreme Healing', 'Guérison suprême'],
        [
          'Your healing dice are always at their maximum.',
          'Tes dés de soin sont toujours au maximum.',
        ],
      ],
    ],
  },
  land: {
    name: ['Circle of the Land', 'Cercle de la Terre'],
    of: 'druid',
    about: ['Draws its spells from a kind of land.', 'Tire ses sorts d’un type de terrain.'],
    gains: [
      always(
        ['Circle of the Land Spells', 'Sorts du cercle de la Terre'],
        [
          'After each long rest, choose a land. Its spells are prepared at levels 3, 5, 7 and 9. Arid: Blur, Burning Hands, Fire Bolt; Fireball; Blight; Wall of Stone. Polar: Fog Cloud, Hold Person, Ray of Frost; Sleet Storm; Ice Storm; Cone of Cold. Temperate: Misty Step, Shocking Grasp, Sleep; Lightning Bolt; Freedom of Movement; Tree Stride. Tropical: Acid Splash, Ray of Sickness, Web; Stinking Cloud; Polymorph; Insect Plague.',
          'Après chaque repos long, choisis un terrain. Ses sorts sont préparés aux niveaux 3, 5, 7 et 9. Aride : Flou, Mains brûlantes, Trait de feu ; Boule de feu ; Flétrissement ; Mur de pierre. Polaire : Nappe de brouillard, Immobilisation de personne, Rayon de givre ; Tempête de neige ; Tempête de grêle ; Cône de froid. Tempéré : Pas brumeux, Poigne électrique, Sommeil ; Éclair ; Liberté de mouvement ; Passage par les arbres. Tropical : Aspersion d’acide, Rayon empoisonné, Toile d’araignée ; Nuage puant ; Métamorphose ; Fléau d’insectes.',
        ],
      ),
      [
        3,
        ['Land’s Aid', 'Aide de la terre'],
        [
          'For a wild shape, within 60 ft. and 10 ft. around: 2d6 necrotic (Constitution for half) to those you choose, and 2d6 healed to one. 3d6 from level 10, 4d6 from 14.',
          'Contre une forme sauvage, à 18 m et sur 3 m de rayon : 2d6 nécrotiques (Constitution pour la moitié) à ceux que tu choisis, et 2d6 de soins à un autre. 3d6 dès le niveau 10, 4d6 dès le 14.',
        ],
      ],
      [
        6,
        ['Natural Recovery', 'Récupération naturelle'],
        [
          'Once per long rest, one circle spell is free; and once, a short rest gives back slots worth half your level, none above level 5.',
          'Une fois par repos long, un sort du cercle est gratuit ; et une fois, un repos court te rend des emplacements pour la moitié de ton niveau, aucun au-delà du niveau 5.',
        ],
      ],
      [
        10,
        ['Nature’s Ward', 'Protection de la nature'],
        [
          'You cannot be poisoned, and resist fire (arid), cold (polar), lightning (temperate) or poison (tropical).',
          'Tu ne peux pas être empoisonné, et résistes au feu (aride), au froid (polaire), à la foudre (tempéré) ou au poison (tropical).',
        ],
      ],
      [
        14,
        ['Nature’s Sanctuary', 'Sanctuaire de la nature'],
        [
          'For a wild shape, a 15 ft. cube of trees within 120 ft. for 1 minute: half cover for you and your allies, who share your resistance.',
          'Contre une forme sauvage, un cube d’arbres de 4,50 m à 36 m pendant 1 minute : abri partiel pour toi et tes alliés, qui partagent ta résistance.',
        ],
      ],
    ],
  },
  champion: {
    name: ['Champion', 'Champion'],
    of: 'fighter',
    about: ['Simple and strong: more critical hits.', 'Simple et fort : plus de coups critiques.'],
    gains: [
      [
        3,
        ['Improved Critical', 'Critique amélioré'],
        ['Critical hits on 19 and 20.', 'Coups critiques sur 19 et 20.'],
      ],
      [
        3,
        ['Remarkable Athlete', 'Athlète remarquable'],
        [
          'Advantage on initiative and Athletics. After a critical hit, move half your speed without opportunity attacks.',
          'Avantage à l’initiative et en Athlétisme. Après un coup critique, déplace-toi de la moitié de ta vitesse sans attaque d’opportunité.',
        ],
      ],
      [
        7,
        ['Additional Fighting Style', 'Style de combat supplémentaire'],
        ['One more fighting style.', 'Un style de combat de plus.'],
      ],
      [
        10,
        ['Heroic Warrior', 'Combattant héroïque'],
        [
          'In a fight, start each turn with heroic inspiration.',
          'En combat, commence chaque tour avec l’inspiration héroïque.',
        ],
      ],
      [
        15,
        ['Superior Critical', 'Critique supérieur'],
        ['Critical hits from 18 to 20.', 'Coups critiques de 18 à 20.'],
      ],
      [
        18,
        ['Survivor', 'Survivant'],
        [
          'Advantage on death saves, where 18 to 20 count as 20. Below half, regain 5 + Constitution hit points at the start of each turn.',
          'Avantage aux sauvegardes contre la mort, où 18 à 20 comptent pour 20. Sous la moitié, récupère 5 + Constitution points de vie au début de chaque tour.',
        ],
      ],
    ],
  },
  openHand: {
    name: ['Warrior of the Open Hand', 'Guerrier de la Main ouverte'],
    of: 'monk',
    about: [
      'Pushes, trips and heals with bare hands.',
      'Repousse, renverse et se soigne à mains nues.',
    ],
    gains: [
      [
        3,
        ['Open Hand Technique', 'Technique de la main ouverte'],
        [
          'Each hit of your flurry can prevent opportunity attacks, push 15 ft. (Strength) or knock down (Dexterity).',
          'Chaque coup de ton déluge peut empêcher les attaques d’opportunité, repousser de 4,50 m (Force) ou faire tomber (Dextérité).',
        ],
      ],
      [
        6,
        ['Wholeness of Body', 'Plénitude physique'],
        [
          'Bonus action: heal a martial arts die + Wisdom, as many times as your Wisdom modifier per long rest.',
          'Action bonus : récupère un dé d’arts martiaux + Sagesse, autant de fois que ton modificateur de Sagesse par repos long.',
        ],
      ],
      [
        11,
        ['Fleet Step', 'Pas véloce'],
        [
          'After any other bonus action, disengage or dash too.',
          'Après toute autre action bonus, désengage-toi ou fonce aussi.',
        ],
      ],
      [
        17,
        ['Quivering Palm', 'Paume vibratoire'],
        [
          'For 4 focus points on a bare-handed hit, vibrations that you can end within as many days as your level: 10d12 force damage, half on a Constitution save.',
          'Contre 4 points de crédo sur un coup à mains nues, des vibrations que tu peux déclencher pendant autant de jours que ton niveau : 10d12 dégâts de force, la moitié si la sauvegarde de Constitution est réussie.',
        ],
      ],
    ],
  },
  devotion: {
    name: ['Oath of Devotion', 'Serment de Dévotion'],
    of: 'paladin',
    about: ['The knight of justice and honesty.', 'Le chevalier de la justice et de l’honnêteté.'],
    gains: [
      always(
        ['Oath of Devotion Spells', 'Sorts du serment de Dévotion'],
        [
          'Always prepared: Protection from Evil and Good, Shield of Faith. At level 5: Aid, Zone of Truth. At 9: Beacon of Hope, Dispel Magic. At 13: Freedom of Movement, Guardian of Faith. At 17: Commune, Flame Strike.',
          'Toujours préparés : Protection contre le mal et le bien, Bouclier de la foi. Au niveau 5 : Aide, Zone de vérité. Au 9 : Lueur d’espoir, Dissipation de la magie. Au 13 : Liberté de mouvement, Gardien de la foi. Au 17 : Communion, Colonne de flamme.',
        ],
      ),
      [
        3,
        ['Sacred Weapon', 'Arme sacrée'],
        [
          'When you attack, for a channel divinity: for 10 minutes, Charisma added to the attacks of your melee weapon, radiant damage if you like, and light over 20 ft.',
          'Quand tu attaques, contre un conduit divin : pendant 10 minutes, le Charisme ajouté aux attaques de ton arme de corps à corps, des dégâts radiants si tu veux, et de la lumière sur 6 m.',
        ],
      ],
      [
        7,
        ['Aura of Devotion', 'Aura de dévotion'],
        [
          'In your aura, you and your allies cannot be charmed.',
          'Dans ton aura, toi et tes alliés ne pouvez pas être charmés.',
        ],
      ],
      [
        15,
        ['Smite of Protection', 'Châtiment protecteur'],
        [
          'After a Divine Smite, half cover for you and your allies in your aura until your next turn.',
          'Après un Châtiment divin, abri partiel pour toi et tes alliés dans ton aura jusqu’à ton prochain tour.',
        ],
      ],
      [
        20,
        ['Holy Nimbus', 'Nimbe sacré'],
        [
          'Bonus action, once per long rest, 10 minutes: enemies starting their turn in your aura take Charisma + proficiency radiant damage, and you have advantage on saves against fiends and undead.',
          'Action bonus, une fois par repos long, 10 minutes : les ennemis qui commencent leur tour dans ton aura subissent Charisme + maîtrise en dégâts radiants, et tu as l’avantage aux sauvegardes contre les fiélons et les morts-vivants.',
        ],
      ],
    ],
  },
  hunter: {
    name: ['Hunter', 'Chasseur'],
    of: 'ranger',
    about: ['Knows how to bring down any prey.', 'Sait abattre n’importe quelle proie.'],
    gains: [
      [
        3,
        ['Hunter’s Lore', 'Savoir du chasseur'],
        [
          'You know the immunities, resistances and vulnerabilities of the creature you marked.',
          'Tu connais les immunités, résistances et vulnérabilités de la créature que tu as marquée.',
        ],
      ],
      [
        3,
        ['Hunter’s Prey', 'Proie du chasseur'],
        [
          'Choose, and change after a rest. Once per turn, +1d8 damage to a creature already hurt; or once per turn, a second attack against another creature within 5 ft. of the first.',
          'Choisis, et change après un repos. Une fois par tour, +1d8 dégâts à une créature déjà blessée ; ou une fois par tour, une deuxième attaque contre une autre créature à 1,50 m de la première.',
        ],
      ],
      [
        7,
        ['Defensive Tactics', 'Tactique défensive'],
        [
          'Choose, and change after a rest. Opportunity attacks against you have disadvantage; or who hits you has disadvantage on its other attacks against you this turn.',
          'Choisis, et change après un repos. Les attaques d’opportunité contre toi ont le désavantage ; ou qui te touche a le désavantage à ses autres attaques contre toi ce tour-ci.',
        ],
      ],
      [
        11,
        ['Superior Hunter’s Prey', 'Proie supérieure du chasseur'],
        [
          'Once per turn, the damage of Hunter’s Mark also reaches another creature within 30 ft. of the first.',
          'Une fois par tour, les dégâts de Marque du chasseur touchent aussi une autre créature à 9 m de la première.',
        ],
      ],
      [
        15,
        ['Superior Hunter’s Defense', 'Défense supérieure du chasseur'],
        [
          'Reaction: resist the damage you take, and its type until the end of the turn.',
          'Réaction : résiste aux dégâts que tu subis, et à leur type jusqu’à la fin du tour.',
        ],
      ],
    ],
  },
  thief: {
    name: ['Thief', 'Voleur'],
    of: 'rogue',
    about: [
      'Quick hands, and at ease on the roofs.',
      'Des mains rapides, et à l’aise sur les toits.',
    ],
    gains: [
      [
        3,
        ['Fast Hands', 'Mains lestes'],
        [
          'Bonus action: pick a lock or a pocket, disarm a trap, or use an object, even magic.',
          'Action bonus : crochète une serrure, vide une poche, désarme un piège ou utilise un objet, même magique.',
        ],
      ],
      [
        3,
        ['Second-Story Work', 'Monte-en-l’air'],
        [
          'You climb at your speed, and jump with Dexterity.',
          'Tu escalades à ta vitesse, et sautes avec la Dextérité.',
        ],
      ],
      [
        9,
        ['Supreme Sneak', 'Furtivité suprême'],
        [
          'Give up 1d6 of sneak attack to stay hidden after attacking, if you end your turn behind good cover.',
          'Renonce à 1d6 d’attaque sournoise pour rester caché après avoir attaqué, si tu finis ton tour bien à l’abri.',
        ],
      ],
      [
        13,
        ['Use Magic Device', 'Usage d’objets magiques'],
        [
          'Four attuned objects; a charge is not spent on a 6 of a d6; you can use any scroll.',
          'Quatre objets harmonisés ; une charge n’est pas dépensée sur un 6 au d6 ; tu peux utiliser tout parchemin.',
        ],
      ],
      [
        17,
        ['Thief’s Reflexes', 'Réflexes de voleur'],
        [
          'Two turns in the first round: at your initiative, and 10 lower.',
          'Deux tours au premier round : à ton initiative, et 10 plus bas.',
        ],
      ],
    ],
  },
  draconic: {
    name: ['Draconic Sorcery', 'Sorcellerie draconique'],
    of: 'sorcerer',
    about: [
      'The blood of a dragon, its scales and its wings.',
      'Le sang d’un dragon, ses écailles et ses ailes.',
    ],
    toughness: 1,
    gains: [
      [
        3,
        ['Draconic Resilience', 'Résistance draconique'],
        [
          'One more hit point per level. Without armor, your AC is 10 + Dexterity + Charisma.',
          'Un point de vie de plus par niveau. Sans armure, ta CA est de 10 + Dextérité + Charisme.',
        ],
      ],
      always(
        ['Draconic Spells', 'Sorts draconiques'],
        [
          'Always prepared: Alter Self, Chromatic Orb, Command, Dragon’s Breath. At level 5: Fear, Fly. At 7: Arcane Eye, Charm Monster. At 9: Legend Lore, Summon Dragon.',
          'Toujours préparés : Modification d’apparence, Orbe chromatique, Injonction, Souffle du dragon. Au niveau 5 : Peur, Vol. Au 7 : Œil arcanique, Charme-monstre. Au 9 : Légende, Convocation de dragon.',
        ],
      ),
      [
        6,
        ['Elemental Affinity', 'Affinité élémentaire'],
        [
          'Choose acid, cold, fire, lightning or poison: you resist it, and add Charisma to one damage roll of your spells of this type.',
          'Choisis acide, froid, feu, foudre ou poison : tu y résistes, et ajoutes le Charisme à un jet de dégâts de tes sorts de ce type.',
        ],
      ],
      [
        14,
        ['Dragon Wings', 'Ailes de dragon'],
        [
          'Bonus action: fly 60 ft. for 1 hour, once per long rest, or for 3 sorcery points.',
          'Action bonus : vole à 18 m pendant 1 heure, une fois par repos long, ou contre 3 points de sorcellerie.',
        ],
      ],
      [
        18,
        ['Dragon Companion', 'Compagnon dragon'],
        [
          'Summon Dragon is free once per long rest, and can do without concentration, for 1 minute.',
          'Convocation de dragon est gratuit une fois par repos long, et peut se passer de concentration, pendant 1 minute.',
        ],
      ],
    ],
  },
  fiend: {
    name: ['Fiend Patron', 'Protecteur Fiélon'],
    of: 'warlock',
    about: [
      'A pact with a power of the lower planes.',
      'Un pacte avec une puissance des plans inférieurs.',
    ],
    gains: [
      [
        3,
        ['Dark One’s Blessing', 'Bénédiction du Ténébreux'],
        [
          'When an enemy falls to 0 by your hand, or within 10 ft. of you: Charisma + your level in temporary hit points.',
          'Quand un ennemi tombe à 0 par ta main, ou à 3 m de toi : Charisme + ton niveau en points de vie temporaires.',
        ],
      ],
      always(
        ['Fiend Spells', 'Sorts du Fiélon'],
        [
          'Always prepared: Burning Hands, Command, Scorching Ray, Suggestion. At level 5: Fireball, Stinking Cloud. At 7: Fire Shield, Wall of Fire. At 9: Geas, Insect Plague.',
          'Toujours préparés : Mains brûlantes, Injonction, Rayon ardent, Suggestion. Au niveau 5 : Boule de feu, Nuage puant. Au 7 : Bouclier de feu, Mur de feu. Au 9 : Quête, Fléau d’insectes.',
        ],
      ),
      [
        6,
        ['Dark One’s Own Luck', 'Chance du Ténébreux'],
        [
          'Add 1d10 to a check or a save, as many times as your Charisma modifier per long rest.',
          'Ajoute 1d10 à un test ou une sauvegarde, autant de fois que ton modificateur de Charisme par repos long.',
        ],
      ],
      [
        10,
        ['Fiendish Resilience', 'Résistance fiélonne'],
        [
          'After each rest, choose a type of damage to resist, except force.',
          'Après chaque repos, choisis un type de dégâts auquel résister, sauf de force.',
        ],
      ],
      [
        14,
        ['Hurl Through Hell', 'Traversée des Enfers'],
        [
          'Once per long rest, or for a pact slot, on a hit: Charisma save, or 8d10 psychic damage (not to fiends) and gone until the end of your next turn.',
          'Une fois par repos long, ou contre un emplacement de pacte, sur un coup : sauvegarde de Charisme, ou 8d10 dégâts psychiques (pas aux fiélons) et disparu jusqu’à la fin de ton prochain tour.',
        ],
      ],
    ],
  },
  evoker: {
    name: ['Evoker', 'Évocateur'],
    of: 'wizard',
    about: [
      'Master of explosions that spare friends.',
      'Maître des explosions qui épargnent les amis.',
    ],
    gains: [
      [
        3,
        ['Evocation Savant', 'Savant en évocation'],
        [
          'Two evocation spells of level 2 or lower join your spellbook, and one more at each new level of slots.',
          'Deux sorts d’évocation de niveau 2 au plus rejoignent ton grimoire, et un de plus à chaque nouveau niveau d’emplacement.',
        ],
      ],
      [
        3,
        ['Potent Cantrip', 'Tour de magie puissant'],
        [
          'Your cantrips deal half their damage even when they miss or the save succeeds.',
          'Tes tours de magie font la moitié de leurs dégâts même quand ils ratent ou que la sauvegarde est réussie.',
        ],
      ],
      [
        6,
        ['Sculpt Spells', 'Façonnage de sorts'],
        [
          'Your evocations spare 1 + their level creatures you choose.',
          'Tes évocations épargnent 1 + leur niveau créatures de ton choix.',
        ],
      ],
      [
        10,
        ['Empowered Evocation', 'Évocation renforcée'],
        [
          'Add Intelligence to one damage roll of your evocations.',
          'Ajoute l’Intelligence à un jet de dégâts de tes évocations.',
        ],
      ],
      [
        14,
        ['Overchannel', 'Surcharge'],
        [
          'A spell of level 5 or lower deals its maximum damage. Again before a long rest: 2d12 necrotic damage per spell level to you, 1d12 more each time.',
          'Un sort de niveau 5 au plus fait ses dégâts maximum. Encore avant un repos long : 2d12 dégâts nécrotiques par niveau du sort pour toi, 1d12 de plus à chaque fois.',
        ],
      ],
    ],
  },
} as const satisfies Record<string, ReadySubclass>;

const CHANGE_LIST: Both = [
  'Intelligence, Wisdom or Charisma casts them.',
  'L’Intelligence, la Sagesse ou le Charisme les lance.',
];

/** The four backgrounds of the free rules. Shortened from the System Reference Document 5.2.1 (CC-BY-4.0). */
const BACKGROUNDS = {
  acolyte: {
    name: ['Acolyte', 'Acolyte'],
    about: ['Grew up serving a temple.', 'A grandi au service d’un temple.'],
    abilities: ['int', 'wis', 'cha'],
    feat: [
      `Magic Initiate (cleric). Two cleric cantrips and one level 1 cleric spell, free once per long rest. ${CHANGE_LIST[0]}`,
      `Initié à la magie (clerc). Deux tours de magie de clerc et un sort de clerc de niveau 1, gratuit une fois par repos long. ${CHANGE_LIST[1]}`,
    ],
    given: ['insight', 'religion'],
    tools: ['calligrapher’s supplies', 'matériel de calligraphe'],
    items: [
      [1, 'Calligrapher’s supplies', 'Matériel de calligraphe'],
      [1, 'Book of prayers', 'Livre de prières'],
      [1, 'Holy symbol', 'Symbole sacré'],
      [10, 'Sheet of parchment', 'Feuille de parchemin'],
      [1, 'Robe', 'Robe'],
    ],
    gold: 8,
    gains: [],
  },
  criminal: {
    name: ['Criminal', 'Criminel'],
    about: ['Lived from theft in the back streets.', 'A vécu de vols dans les ruelles.'],
    abilities: ['dex', 'con', 'int'],
    feat: [
      'Alert. Add your proficiency bonus to initiative, and swap your place with a willing ally.',
      'Vigilant. Ajoute ton bonus de maîtrise à l’initiative, et échange ta place avec un allié d’accord.',
    ],
    given: ['sleightOfHand', 'stealth'],
    tools: ['thieves’ tools', 'outils de voleur'],
    items: [
      [2, 'Dagger', 'Dague'],
      [1, 'Thieves’ tools', 'Outils de voleur'],
      [1, 'Crowbar', 'Pied-de-biche'],
      [2, 'Pouch', 'Bourse'],
      [1, 'Traveler’s clothes', 'Vêtements de voyage'],
    ],
    gold: 16,
    gains: [],
  },
  sage: {
    name: ['Sage', 'Sage'],
    about: ['Spent years in books and libraries.', 'A passé des années dans les livres.'],
    abilities: ['con', 'int', 'wis'],
    feat: [
      `Magic Initiate (wizard). Two wizard cantrips and one level 1 wizard spell, free once per long rest. ${CHANGE_LIST[0]}`,
      `Initié à la magie (magicien). Deux tours de magie de magicien et un sort de magicien de niveau 1, gratuit une fois par repos long. ${CHANGE_LIST[1]}`,
    ],
    given: ['arcana', 'history'],
    tools: ['calligrapher’s supplies', 'matériel de calligraphe'],
    items: [
      [1, 'Quarterstaff', 'Bâton'],
      [1, 'Calligrapher’s supplies', 'Matériel de calligraphe'],
      [1, 'Book of history', 'Livre d’histoire'],
      [8, 'Sheet of parchment', 'Feuille de parchemin'],
      [1, 'Robe', 'Robe'],
    ],
    gold: 8,
    gains: [],
  },
  soldier: {
    name: ['Soldier', 'Soldat'],
    about: ['Went to war before the adventure.', 'A fait la guerre avant l’aventure.'],
    abilities: ['str', 'dex', 'con'],
    feat: [
      'Savage Attacker. Once per turn, roll the damage dice of your weapon twice and keep either.',
      'Attaquant sauvage. Une fois par tour, lance deux fois les dés de dégâts de ton arme et garde ceux que tu veux.',
    ],
    given: ['athletics', 'intimidation'],
    tools: ['one gaming set', 'un jeu au choix'],
    items: [
      [1, 'Spear', 'Lance'],
      [1, 'Shortbow', 'Arc court'],
      [20, 'Arrow', 'Flèche'],
      [1, 'Gaming set', 'Jeu'],
      [1, 'Healer’s kit', 'Trousse de soins'],
      [1, 'Quiver', 'Carquois'],
      [1, 'Traveler’s clothes', 'Vêtements de voyage'],
    ],
    gold: 14,
    gains: [],
  },
} as const satisfies Record<string, ReadyBackground>;

export type Language = 'en' | 'fr';

/** How the French names are also written, for a woman most of the time: a sheet says “Magicienne”. */
const OTHER_NAMES: Readonly<Record<string, readonly string[]>> = {
  'species.dwarf': ['Naine'],
  'species.halfling': ['Halfeline'],
  'species.human': ['Humaine'],
  'species.orc': ['Orque'],
  'species.tiefling': ['Tieffeline'],
  'role.cleric': ['Clergesse'],
  'role.druid': ['Druidesse'],
  'role.fighter': ['Guerrière'],
  'role.paladin': ['Paladine'],
  'role.ranger': ['Rôdeuse'],
  'role.rogue': ['Roublarde'],
  'role.sorcerer': ['Ensorceleuse'],
  'role.wizard': ['Magicienne'],
  'subclass.champion': ['Championne'],
  'subclass.openHand': ['Guerrière de la Main ouverte'],
  'subclass.hunter': ['Chasseuse'],
  'subclass.thief': ['Voleuse'],
  'subclass.evoker': ['Évocatrice'],
  'background.criminal': ['Criminelle'],
  'background.soldier': ['Soldate'],
};

/** Gives every choice of the free rules, in the language of the reader. */
export function readyChoices(language: Language): Choice[] {
  /** Picks the text of the language. */
  const say = (text: Both | undefined) => text?.[language === 'en' ? 0 : 1] ?? '';
  /** Writes what a character receives, the first levels first. */
  const gainsOf = (gains: readonly ReadyGain[]): Gain[] =>
    gains
      .map(([level, name, text]) => ({ level, name: say(name), text: say(text) }))
      .sort((a, b) => a.level - b.level);
  /** Writes what every kind of choice has. */
  const common = (kind: ChoiceKind, key: string, ready: ReadyChoice) => ({
    ...EMPTY_CHOICE,
    id: `${kind}.${key}`,
    kind,
    own: false,
    names: [...ready.name, ...(OTHER_NAMES[`${kind}.${key}`] ?? [])],
    name: say(ready.name),
    about: say(ready.about),
    skillCount: ready.skillCount ?? 0,
    skills: ready.skills === 'any' ? SKILL_NAMES : (ready.skills ?? []),
    toughness: ready.toughness ?? 0,
    gains: gainsOf(ready.gains),
  });
  /** Writes the lineages of a species, and what it gives while none is chosen. */
  const lineagesOf = (ready: ReadyLineages, { gains }: ReadyChoice): Lineages => ({
    question: say(ready.question),
    asks: gains.flatMap(([, name]) => (ready.asks.includes(name[0]) ? [say(name)] : [])),
    gains: gainsOf(gains),
    castWith: ready.casts
      ? { int: say(CAST_WITH.int), wis: say(CAST_WITH.wis), cha: say(CAST_WITH.cha) }
      : {},
    grouped: ready.grouped ?? false,
    options: Object.entries(ready.options).map(([lineage, option]) => ({
      key: lineage,
      short: say(option.short),
      about: say(option.about),
      name: say(option.name),
      names: [...option.name, ...(option.also ?? [])],
      speed: say(option.speed),
      resistance: say(option.resistance),
      gains: gainsOf(option.gains),
    })),
  });
  /** Writes the things carried at the start. */
  const carried = (items: ReadyBackground['items']) =>
    items.map(([quantity, en, fr]) => ({ name: say([en, fr]), quantity }));
  /** Writes one line of what a character knows how to use. */
  const line = (label: Both, text: Both | undefined) =>
    text
      ? [language === 'en' ? `${say(label)}: ${say(text)}` : `${say(label)} : ${say(text)}`]
      : [];
  const tools: Both = ['Tools', 'Outils'];

  const species = Object.entries<ReadySpecies>(SPECIES).map(([key, ready]) => ({
    ...common('species', key, ready),
    size: say(ready.size),
    speed: say(ready.speed),
    ...(LINEAGES[key] && { lineages: lineagesOf(LINEAGES[key], ready) }),
  }));
  const roles = Object.entries<ReadyRole>(ROLES).map(([key, ready]) => ({
    ...common('role', key, ready),
    hitDie: ready.hitDie,
    saves: ready.saves,
    scores: ready.scores,
    casting: ready.casting,
    training: [
      ...line(['Weapons', 'Armes'], ready.weapons),
      ...line(['Armor', 'Armures'], ready.armor),
      ...line(tools, ready.tools),
    ].join('\n'),
    armor: { plus: null, ...ready.wears } satisfies Armor,
    items: carried(ready.kit.items),
    gold: ready.kit.gold,
    weapons: ready.kit.attacks.map((key): Weapon => {
      const weapon: ReadyWeapon = WEAPONS[key];
      return {
        name: say(weapon.name),
        dice: weapon.dice,
        type: say(weapon.type),
        range: say(weapon.range ?? CLOSE),
        note: say(weapon.note),
        ability: weapon.ability,
      };
    }),
  }));
  const subclasses = Object.entries<ReadySubclass>(SUBCLASSES).map(([key, ready]) => ({
    ...common('subclass', key, ready),
    role: say(ROLES[ready.of].name),
  }));
  const backgrounds = Object.entries<ReadyBackground>(BACKGROUNDS).map(([key, ready]) => ({
    ...common('background', key, ready),
    skillCount: ready.given.length,
    skills: ready.given,
    abilities: ready.abilities,
    feat: say(ready.feat),
    training: line(tools, ready.tools).join(''),
    items: carried(ready.items),
    gold: ready.gold,
  }));
  const all: Record<ChoiceKind, Choice[]> = {
    species,
    role: roles,
    subclass: subclasses,
    background: backgrounds,
  };
  return CHOICE_KINDS.flatMap((kind) => all[kind]);
}
