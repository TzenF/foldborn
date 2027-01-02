import type { Both } from '../../rules/src/both.ts';
import type { GearKey } from '../../rules/src/gear.ts';
import type { Figure } from '../../rules/src/campaign.ts';
import type { Skill, SheetText } from '../../rules/src/sheet.ts';
import type { LIGHTHOUSE_FOES } from './lighthouse-foes.ts';

/** The words of the campaign that visitors open: « Le phare éteint », written for the demo, in both languages. */
export const CAMPAIGN: { readonly name: Both; readonly universe: Both } = {
  name: ['The dark lighthouse', 'Le phare éteint'],
  universe: [
    `A fishing village, three missing boats.

Greycliff lives off its harbor and the lighthouse that guides the boats home. For a month, the light has gone out on some nights. Three boats have not come back, and nobody in the village wants to talk about it.

What the players do not know: Odo, the harbor master, has the lamp put out when a full boat sails home. The boats break on the reef, his wreckers empty them, and an ogre winches the crates up through the cave under the lighthouse.`,
    `Un village de pêcheurs, trois bateaux disparus.

Grisecôte vit de son port et du phare qui ramène les bateaux. Depuis un mois, certaines nuits, la lumière s’éteint. Trois bateaux ne sont pas rentrés, et personne au village ne veut en parler.

Ce que les joueurs ne savent pas : Odon, le maître du port, fait éteindre la lampe quand un bateau plein rentre. Les bateaux se brisent sur les récifs, ses naufrageurs les vident, et un ogre remonte les caisses par la grotte, sous le phare.`,
  ],
};

/** What a player's character is made of: the lists of the app do the rest. */
export interface HeroWords {
  readonly name: string;
  readonly player: string;
  readonly figure: Figure;
  readonly species: string;
  readonly lineage?: string;
  readonly role: string;
  readonly subclass: string;
  readonly background: string;
  readonly skills: readonly Skill[];
  /** The English names of the spells. */
  readonly spells: readonly string[];
  readonly texts: Partial<Record<SheetText, Both>>;
  readonly note: Both;
}

export const HEROES = {
  brann: {
    name: 'Brann',
    player: 'Camille',
    figure: 'knight',
    species: 'species.human',
    role: 'role.fighter',
    subclass: 'subclass.champion',
    background: 'background.soldier',
    skills: ['perception', 'survival'],
    spells: [],
    texts: {
      languages: ['Common, Dwarvish and a few words of Orc', 'Commun, nain et quelques mots d’orc'],
      personality: [
        'Counts the exits before sitting down, and gives short answers.',
        'Compte les sorties avant de s’asseoir, et répond en peu de mots.',
      ],
      ideals: ['Nobody is left behind.', 'On ne laisse personne derrière.'],
      bonds: [
        'His brother was on the second boat that vanished.',
        'Son frère était sur le deuxième bateau disparu.',
      ],
      flaws: [
        'He cannot swim, and tells nobody.',
        'Il ne sait pas nager, et ne le dit à personne.',
      ],
      past: [
        'Ten years in the guard of a big port, until the night he let a prisoner go.',
        'Dix ans dans la garde d’un grand port, jusqu’à la nuit où il a laissé partir un prisonnier.',
      ],
    },
    note: [
      'Promised the innkeeper to bring back news of the three crews.',
      'A promis à l’aubergiste de rapporter des nouvelles des trois équipages.',
    ],
  },
  wren: {
    name: 'Wren',
    player: 'Sacha',
    figure: 'rogue',
    species: 'species.halfling',
    role: 'role.rogue',
    subclass: 'subclass.thief',
    background: 'background.criminal',
    skills: ['acrobatics', 'perception', 'investigation', 'insight'],
    spells: [],
    texts: {
      languages: [
        'Common, Halfling, Thieves’ Cant, Elvish, Goblin',
        'Commun, halfelin, argot des voleurs, elfique, gobelin',
      ],
      personality: [
        'Talks all the time, except when it matters.',
        'Parle tout le temps, sauf quand c’est important.',
      ],
      ideals: ['A closed door is a question.', 'Une porte fermée, c’est une question.'],
      bonds: [
        'Owes her life to Oda, and hates being reminded of it.',
        'Doit la vie à Oda, et déteste qu’on le lui rappelle.',
      ],
      flaws: [
        'Always takes something with her when she leaves.',
        'Emporte toujours quelque chose en partant.',
      ],
      past: [
        'Used to rob the warehouses of the coast. She knows the marks painted on the crates.',
        'A cambriolé les entrepôts de la côte. Elle connaît les marques peintes sur les caisses.',
      ],
    },
    note: [
      'Kept the silver ring of the wreck without telling the others.',
      'A gardé la bague en argent de l’épave sans le dire aux autres.',
    ],
  },
  isolde: {
    name: 'Isolde',
    player: 'Robin',
    figure: 'mage',
    species: 'species.elf',
    lineage: 'wood',
    role: 'role.wizard',
    subclass: 'subclass.evoker',
    background: 'background.sage',
    skills: ['investigation', 'insight'],
    spells: [
      'Fire Bolt',
      'Light',
      'Mage Hand',
      'Magic Missile',
      'Mage Armor',
      'Shield',
      'Detect Magic',
      'Sleep',
      'Burning Hands',
      'Misty Step',
      'Scorching Ray',
    ],
    texts: {
      languages: ['Common, Elvish', 'Commun, elfique'],
      personality: [
        'Corrects everyone, and says sorry afterward.',
        'Corrige tout le monde, puis demande pardon.',
      ],
      ideals: [
        'A light that is put out always hides something.',
        'Une lumière qu’on éteint cache toujours quelque chose.',
      ],
      bonds: [
        'Drew the plans of this lighthouse when she was a student.',
        'A dessiné les plans de ce phare quand elle étudiait.',
      ],
      flaws: [
        'Forgets to eat, sleep, and be afraid.',
        'Oublie de manger, de dormir et d’avoir peur.',
      ],
      past: [
        'Left her library to see if the sea looked like the books.',
        'A quitté sa bibliothèque pour voir si la mer ressemblait aux livres.',
      ],
    },
    note: [
      'Understood that the lamp has no fault: someone puts it out.',
      'A compris que la lampe marche très bien : quelqu’un l’éteint.',
    ],
  },
  oda: {
    name: 'Oda',
    player: 'Alex',
    figure: 'monk',
    species: 'species.dwarf',
    role: 'role.cleric',
    subclass: 'subclass.life',
    background: 'background.acolyte',
    skills: ['medicine', 'history'],
    spells: [
      'Guidance',
      'Sacred Flame',
      'Spare the Dying',
      'Bless',
      'Cure Wounds',
      'Healing Word',
      'Shield of Faith',
      'Aid',
      'Lesser Restoration',
      'Spiritual Weapon',
    ],
    texts: {
      languages: ['Common, Dwarvish, Giant', 'Commun, nain, géant'],
      personality: ['Laughs loudly, prays quietly.', 'Rit très fort, et prie tout bas.'],
      ideals: [
        'You help first, you ask questions later.',
        'On aide d’abord, on pose les questions après.',
      ],
      bonds: [
        'Carries the bell of a chapel that the sea took.',
        'Porte la cloche d’une chapelle que la mer a prise.',
      ],
      flaws: ['Believes everyone who cries.', 'Croit tous les gens qui pleurent.'],
      past: [
        'Looked after sailors for thirty years, and buried many of them.',
        'A soigné des marins pendant trente ans, et en a enterré beaucoup.',
      ],
    },
    note: [
      'Noticed that Anselm’s hands shake when someone says his daughter’s name.',
      'A remarqué que les mains d’Anselme tremblent quand on parle de sa fille.',
    ],
  },
} as const satisfies Record<string, HeroWords>;
export type HeroKey = keyof typeof HEROES;

/** The people met on the way, who take no side in a fight. */
export const PEOPLE = {
  anselm: {
    name: ['Anselm', 'Anselme'],
    figure: 'monk',
    role: ['Lighthouse keeper', 'Gardien du phare'],
    texts: {
      appearance: [
        'Sixty years old, a coat stained with oil, and he has not slept.',
        'Soixante ans, un manteau taché d’huile, et des nuits sans sommeil.',
      ],
      personality: [
        'Polite, ashamed, and in a hurry to see you go.',
        'Poli, honteux, et pressé de te voir partir.',
      ],
      voice: ['Speaks low and looks at the door.', 'Parle bas en regardant la porte.'],
      wants: ['To see his daughter again.', 'Revoir sa fille.'],
      hides: [
        'He puts the lamp out himself: Odo holds Wenna in the cave.',
        'C’est lui qui éteint la lampe : Odon retient Wenna dans la grotte.',
      ],
    },
  },
  wenna: {
    name: ['Wenna', 'Wenna'],
    figure: 'scav',
    role: ['The keeper’s daughter', 'Fille du gardien'],
    texts: {
      appearance: [
        'Twenty years old, short hair, and rope burns on her wrists.',
        'Vingt ans, les cheveux courts, et des marques de corde aux poignets.',
      ],
      personality: [
        'More angry than afraid. She has already counted the guards.',
        'Plus en colère qu’effrayée. Elle a déjà compté les gardes.',
      ],
      voice: ['Straight to the point.', 'Va droit au but.'],
      wants: [
        'To get out, and to take the sailors with her.',
        'Sortir, et emmener les marins avec elle.',
      ],
      hides: [
        'She knows a way through the water, at low tide.',
        'Elle connaît un passage par l’eau, à marée basse.',
      ],
    },
  },
  mabel: {
    name: ['Mabel', 'Mabel'],
    figure: 'rogue',
    role: ['Innkeeper', 'Aubergiste'],
    texts: {
      appearance: [
        'Big arms, a red scarf, and three empty chairs in her inn.',
        'De gros bras, un foulard rouge, et trois chaises vides dans son auberge.',
      ],
      personality: [
        'Warm. She only stops smiling when Odo comes in.',
        'Chaleureuse. Elle ne perd son sourire que quand Odon entre.',
      ],
      voice: ['Calls everyone “my dear”.', 'Appelle tout le monde « mon petit ».'],
      wants: ['To know what became of the crews.', 'Savoir ce que sont devenus les équipages.'],
      hides: [
        'She found a letter from Anselm under her door, and she is afraid of it.',
        'Elle a trouvé une lettre d’Anselme sous sa porte, et elle en a peur.',
      ],
    },
  },
} as const satisfies Record<
  string,
  {
    readonly name: Both;
    readonly figure: Figure;
    readonly role: Both;
    readonly texts: Partial<Record<SheetText, Both>>;
  }
>;
export type PersonKey = keyof typeof PEOPLE;

/** The enemies, each made from one that is ready in the app. */
export const ENEMIES = {
  ogre: {
    from: 'ogre',
    name: ['Ogre', 'Ogre'],
    texts: {
      personality: [
        'Not wicked: tired. He turns the winch in exchange for fish.',
        'Pas méchant : fatigué. Il tourne le treuil contre du poisson.',
      ],
      wants: ['To eat, then to sleep.', 'Manger, puis dormir.'],
      hides: [
        'He stops fighting if someone offers him food.',
        'Il arrête de se battre si on lui offre à manger.',
      ],
    },
  },
  wrecker: {
    from: 'bandit',
    name: ['Wrecker', 'Naufrageur'],
    texts: {
      personality: [
        'Fishermen without a boat, paid by Odo.',
        'Des pêcheurs sans bateau, payés par Odon.',
      ],
      wants: ['The money, without the prison.', 'L’argent, sans la prison.'],
    },
  },
  odo: {
    from: 'guard',
    name: ['Odo', 'Odon'],
    texts: {
      appearance: [
        'A fine blue coat, far too new for a harbor master.',
        'Un beau manteau bleu, bien trop neuf pour un maître du port.',
      ],
      personality: [
        'Friendly and helpful. He offers to pay for the drinks.',
        'Aimable, serviable. Il propose de payer à boire.',
      ],
      voice: ['Smiles before each sentence.', 'Sourit avant chaque phrase.'],
      wants: ['One more boat, then to leave rich.', 'Un dernier bateau, puis partir riche.'],
      hides: [
        'He keeps the list of the cargoes in his coat.',
        'Il garde la liste des cargaisons dans son manteau.',
      ],
    },
  },
} as const satisfies Record<
  string,
  {
    readonly from: keyof typeof LIGHTHOUSE_FOES;
    readonly name: Both;
    readonly texts: Partial<Record<SheetText, Both>>;
  }
>;
export type EnemyKey = keyof typeof ENEMIES;

export const MAP_NAMES = {
  quay: ['The quay of Greycliff', 'Le quai de Grisecôte'],
  wreck: ['The wreck', 'L’épave'],
  cave: ['The cave under the lighthouse', 'La grotte sous le phare'],
  lantern: ['The lantern room', 'La lanterne du phare'],
} as const satisfies Record<string, Both>;

/** What only the game master sees on the maps. */
export const MARKS = {
  net: [
    'A net hidden under the sand. Dexterity 12, or held until someone cuts it.',
    'Un filet caché sous le sable. Dextérité 12, ou bloqué jusqu’à ce que quelqu’un le coupe.',
  ],
  cell: [
    'Wenna and six sailors are locked in here. Odo has the key.',
    'Wenna et six marins sont enfermés ici. Odon a la clé.',
  ],
  winch: [
    'The winch: pulling the lever drops the crates.',
    'Le treuil : tirer le levier fait tomber les caisses.',
  ],
} as const satisfies Record<string, Both>;

/** One chapter, as it is written. */
export interface ChapterWords {
  readonly name: Both;
  readonly passages: readonly (readonly [title: Both, text: Both])[];
  readonly summary?: Both;
  readonly question?: Both;
  readonly clues?: readonly Both[];
  readonly letters?: readonly { readonly name: Both; readonly text: Both }[];
}

export const CHAPTERS = {
  quay: {
    name: ['The quay', 'Le quai'],
    passages: [
      [
        ['Arriving', 'L’arrivée'],
        [
          `Evening is falling when you reach Greycliff. Three piers, and only one boat. On the quay, a man is coiling a rope that nobody will use. He sees you, and he goes home.

Above the village, the lighthouse should already be lit. It is not.`,
          `Le soir tombe quand vous arrivez à Grisecôte. Trois pontons, et un seul bateau. Sur le quai, un homme enroule une corde qui ne servira à personne. Il vous voit, et il rentre chez lui.

Au-dessus du village, le phare devrait déjà être allumé. Il ne l’est pas.`,
        ],
      ],
      [
        ['At Mabel’s inn', 'À l’auberge de Mabel'],
        [
          `Three chairs stay empty, with a glass of water in front of each. Mabel serves the soup and says nothing until someone asks about the boats.

She knows the names of the three crews, eleven people in all. She also knows that each boat was coming home full. If someone is kind to her, she shows Anselm’s letter.

Odo comes in at the end of the meal. He is charming, and he advises the players to leave with the morning cart.`,
          `Trois chaises restent vides, un verre d’eau devant chacune. Mabel sert la soupe, et ne dit rien tant que personne ne parle des bateaux.

Elle connaît le nom des trois équipages, onze personnes en tout. Elle sait aussi que chaque bateau rentrait plein. Si quelqu’un est gentil avec elle, elle montre la lettre d’Anselme.

Odon entre à la fin du repas. Il est charmant, et conseille aux joueurs de repartir avec la charrette du matin.`,
        ],
      ],
    ],
    summary: [
      'The village is afraid of its own lighthouse. Mabel gave them the letter of the keeper, and Odo was far too friendly.',
      'Le village a peur de son propre phare. Mabel leur a donné la lettre du gardien, et Odon a été bien trop aimable.',
    ],
    clues: [
      [
        'The three boats were all coming home with a full hold.',
        'Les trois bateaux rentraient tous la cale pleine.',
      ],
      [
        'The keeper has not bought any lamp oil for a month.',
        'Le gardien n’a pas acheté d’huile pour la lampe depuis un mois.',
      ],
    ],
    letters: [
      {
        name: ['The keeper’s letter', 'La lettre du gardien'],
        text: [
          `Mabel,

Do not let anyone sail on nights without a moon. I cannot tell you why.

If you see my Wenna, tell her that I still light the lamp for her, whenever they let me.

Burn this letter.

Anselm`,
          `Mabel,

Ne laisse personne sortir en mer les nuits sans lune. Je ne peux pas te dire pourquoi.

Si tu vois ma Wenna, dis-lui que j’allume encore la lampe pour elle, quand on me laisse faire.

Brûle cette lettre.

Anselme`,
        ],
      },
    ],
  },
  wreck: {
    name: ['The wreck', 'L’épave'],
    passages: [
      [
        ['The beach', 'La plage'],
        [
          `Low tide has uncovered the third boat, the Good Star, broken in two on the sand. The gulls stay away from it.

Searching the front of the hull takes ten minutes. The back is closed by a door that the sand holds shut: it takes strength, or patience.`,
          `La marée basse a découvert le troisième bateau, la Bonne Étoile, cassé en deux sur le sable. Les mouettes ne s’en approchent pas.

Fouiller l’avant de la coque prend dix minutes. L’arrière est fermé par une porte que le sable bloque : il faut de la force, ou de la patience.`,
        ],
      ],
      [
        ['What is missing', 'Ce qui manque'],
        [
          `No bodies, and no cargo. The hold is empty, and it was not the sea: the ropes were cut with a knife, and something very heavy was dragged toward the cliff.

The footprints next to the crates are as long as an arm.`,
          `Pas de corps, et pas de cargaison. La cale est vide, et ce n’est pas la mer : les cordes ont été coupées au couteau, et quelque chose de très lourd a été traîné vers la falaise.

Les traces de pas, à côté des caisses, sont longues comme un bras.`,
        ],
      ],
    ],
    summary: [
      'The Good Star was emptied after the wreck. The tracks lead to the cliff, right under the lighthouse.',
      'La Bonne Étoile a été vidée après le naufrage. Les traces mènent à la falaise, juste sous le phare.',
    ],
    clues: [
      [
        'The ropes of the hold were cut with a knife.',
        'Les cordes de la cale ont été coupées au couteau.',
      ],
      [
        'Huge footprints go from the crates to the cliff.',
        'Des pas énormes vont des caisses à la falaise.',
      ],
      [
        'The logbook says that Odo asked them to come home that very night.',
        'Le journal de bord dit qu’Odon leur a demandé de rentrer cette nuit-là.',
      ],
    ],
  },
  choice: {
    name: ['At the foot of the lighthouse', 'Au pied du phare'],
    passages: [
      [
        ['Two ways', 'Deux chemins'],
        [
          `The lighthouse goes out in front of you. Far out at sea, a small lantern is coming closer: a fourth boat, sailing straight for the reef.

At the same moment, a cry rises from the rocks. Someone is alive down there, under the lighthouse, and the tide is coming in.

The door of the tower is ajar. The mouth of the cave is still dry, but not for long.`,
          `Le phare s’éteint devant vous. Au large, une petite lanterne approche : un quatrième bateau, qui va droit sur les récifs.

Au même moment, un cri monte des rochers. Quelqu’un est vivant là-dessous, sous le phare, et la mer monte.

La porte de la tour est entrouverte. L’entrée de la grotte est encore au sec, mais plus pour longtemps.`,
        ],
      ],
      [
        ['For the game master', 'Pour le maître du jeu'],
        [
          `There is not enough time to do both. Let the players talk, and count out loud if they hesitate.

If they split up, play the cave first, and tell in two sentences what happens in the tower.`,
          `Il n’y a pas le temps de faire les deux. Laisse les joueurs discuter, et compte à voix haute s’ils hésitent.

S’ils se séparent, joue d’abord la grotte, et raconte en deux phrases ce qui se passe dans la tour.`,
        ],
      ],
    ],
    summary: [
      'They heard the cry and chose the cave. The fourth boat is still sailing toward the reef.',
      'Ils ont entendu le cri et choisi la grotte. Le quatrième bateau avance toujours vers les récifs.',
    ],
    question: [
      'Climb and light the lamp, or go down and save whoever is crying out?',
      'Monter rallumer la lampe, ou descendre sauver celui qui crie ?',
    ],
  },
  cave: {
    name: ['The cave', 'La grotte'],
    passages: [
      [
        ['Under the lighthouse', 'Sous le phare'],
        [
          `The sea comes in on the left, black and slow. On the right, crates pile up around a torch, and a staircase climbs into the rock. Between the two, an ogre is turning a winch.

He stops. He sniffs. He says: “They said nobody would come.”`,
          `La mer entre par la gauche, noire et lente. À droite, des caisses s’entassent autour d’une torche, et un escalier monte dans la roche. Entre les deux, un ogre tourne un treuil.

Il s’arrête. Il renifle. Il dit : « Ils avaient dit que personne ne viendrait. »`,
        ],
      ],
      [
        ['During the fight', 'Pendant le combat'],
        [
          `The wreckers shoot from behind the crates. One of them is hidden behind the rocks at the bottom, and comes out if someone goes near the gate.

The ogre fights because he was told to. If someone throws him food, he sits down and eats.

When the ogre falls or gives up, the last wreckers run for the stairs.`,
          `Les naufrageurs tirent à l’abri des caisses. L’un d’eux est caché derrière les rochers, en bas, et sort si quelqu’un approche de la grille.

L’ogre se bat parce qu’on le lui a demandé. Si quelqu’un lui lance à manger, il s’assoit et mange.

Quand l’ogre tombe ou abandonne, les derniers naufrageurs courent vers l’escalier.`,
        ],
      ],
      [
        ['Behind the gate', 'Derrière la grille'],
        [
          `Wenna is holding the bars, with six sailors behind her. “My father is up there. If you get us out, he will light the lamp. That is all he is waiting for.”`,
          `Wenna tient les barreaux, six marins derrière elle. « Mon père est là-haut. Si vous nous sortez d’ici, il rallumera la lampe. Il n’attend que ça. »`,
        ],
      ],
    ],
    clues: [
      [
        'The crates bear the mark of the harbor master.',
        'Les caisses portent la marque du maître du port.',
      ],
      ['The keeper’s daughter is alive.', 'La fille du gardien est vivante.'],
    ],
    letters: [
      {
        name: ['Orders pinned to the winch', 'Les ordres accrochés au treuil'],
        text: [
          `Tonight, one more boat.

Lamp out at eleven. Crates up before the tide.

Feed the big one, he works better.

O.`,
          `Cette nuit, encore un bateau.

Lampe éteinte à onze heures. Les caisses en haut avant la marée.

Donnez à manger au gros, il travaille mieux.

O.`,
        ],
      },
    ],
  },
  lantern: {
    name: ['The lantern room', 'La lanterne'],
    passages: [
      [
        ['At the top', 'Tout en haut'],
        [
          `One hundred and twelve steps. At the top, the great lamp is cold, and Anselm is sitting in front of it with his hands on his knees. Behind him, Odo is wiping his blue coat.

“Good evening”, he says. “You should have taken the cart.”`,
          `Cent douze marches. En haut, la grande lampe est froide, et Anselme est assis devant, les mains sur les genoux. Derrière lui, Odon essuie son manteau bleu.

« Bonsoir, dit-il. Il fallait prendre la charrette. »`,
        ],
      ],
      [
        ['During the fight', 'Pendant le combat'],
        [
          `Lighting the lamp takes a whole turn next to it, and a flame.

If the lamp shines, the fourth boat is saved. But down in the cave, the wreckers hear the alarm: they leave by sea with Wenna and the sailors.`,
          `Allumer la lampe prend un tour entier à côté d’elle, et une flamme.

Si la lampe brille, le quatrième bateau est sauvé. Mais en bas, dans la grotte, les naufrageurs entendent l’alarme : ils partent par la mer avec Wenna et les marins.`,
        ],
      ],
    ],
  },
  relit: {
    name: ['Dawn: the light is back', 'L’aube : le phare rallumé'],
    passages: [
      [
        ['The light', 'La lumière'],
        [
          `Wenna climbs the stairs first. Her father does not say a word: he lights the lamp, and the beam crosses the sea just in time to stop the fourth boat.

In the morning, all the village is on the quay. Six sailors come home. Mabel takes the glasses of water off the tables.

Odo was caught on the road, with his blue coat and his list of cargoes.`,
          `Wenna monte l’escalier la première. Son père ne dit pas un mot : il allume la lampe, et le rayon traverse la mer juste à temps pour arrêter le quatrième bateau.

Au matin, tout le village est sur le quai. Six marins rentrent chez eux. Mabel enlève les verres d’eau des tables.

Odon a été rattrapé sur la route, avec son manteau bleu et sa liste de cargaisons.`,
        ],
      ],
      [
        ['Going further', 'Pour continuer'],
        [
          `Five sailors are still missing. On Odo’s list, a name comes back three times: someone, in the big port, was buying the crates.`,
          `Il manque encore cinq marins. Sur la liste d’Odon, un nom revient trois fois : quelqu’un, au grand port, achetait les caisses.`,
        ],
      ],
    ],
  },
  gone: {
    name: ['Dawn: the village leaves', 'L’aube : le village s’en va'],
    passages: [
      [
        ['The carts', 'Les charrettes'],
        [
          `The lighthouse shines all night, for nobody. The fourth boat is safe, but the cave is empty: the wreckers have left with their prisoners.

In the morning, the families load their carts. They are not running away. They are going to look for their people, along the coast, village after village.

Anselm hands the key of the lighthouse to the players.`,
          `Le phare brille toute la nuit, pour personne. Le quatrième bateau est sauvé, mais la grotte est vide : les naufrageurs sont partis avec leurs prisonniers.

Au matin, les familles chargent leurs charrettes. Elles ne fuient pas. Elles vont chercher les leurs, le long de la côte, village après village.

Anselme tend la clé du phare aux joueurs.`,
        ],
      ],
      [
        ['Going further', 'Pour continuer'],
        [
          `Will the players keep the light, or follow the carts? Both make a good second campaign.`,
          `Les joueurs vont-ils garder la lumière, ou suivre les charrettes ? Les deux font une belle deuxième campagne.`,
        ],
      ],
    ],
  },
} as const satisfies Record<string, ChapterWords>;
export type ChapterKey = keyof typeof CHAPTERS;

/** The two answers to the only decision, and where they lead. */
export const ANSWERS: readonly { readonly text: Both; readonly to: ChapterKey }[] = [
  { text: ['Go down through the cave', 'Descendre par la grotte'], to: 'cave' },
  { text: ['Climb to the lamp', 'Monter à la lampe'], to: 'lantern' },
];

export const LOOT = {
  potion: {
    name: ['Healing potion', 'Potion de soins'],
    hides: ['', ''],
    from: 'wreck',
    quantity: 3,
  },
  lamp: {
    name: ['Copper lantern', 'Lanterne de cuivre'],
    hides: [
      'Its flame turns blue when someone lies next to it.',
      'Sa flamme devient bleue quand quelqu’un ment à côté d’elle.',
    ],
    from: 'wreck',
    quantity: 1,
  },
  ring: {
    name: ['Silver ring', 'Bague en argent'],
    hides: [
      'It belonged to Brann’s brother: his name is engraved inside.',
      'Elle était au frère de Brann : son nom est gravé à l’intérieur.',
    ],
    from: 'wreck',
    quantity: 1,
  },
} as const satisfies Record<
  string,
  {
    readonly name: Both;
    readonly hides: Both;
    readonly from: ChapterKey;
    readonly quantity: number;
  }
>;

/** The counter of Mabel’s inn: ordinary things, and one that she would love to get rid of. */
export const COUNTER = {
  name: ['Mabel’s counter', 'Le comptoir de Mabel'],
  wares: ['rope', 'torch', 'oil', 'blanket', 'waterskin', 'ration', 'bell'],
  /** There is only one left. */
  rare: 'grappling-hook',
  compass: {
    name: ['Compass of the drowned', 'Boussole des noyés'],
    seen: ['A compass that never points north', 'Une boussole qui n’indique jamais le nord'],
    about: [
      'Once a day, it points to the nearest shipwreck for one hour.',
      'Une fois par jour, elle indique l’épave la plus proche pendant une heure.',
    ],
    hides: [
      'At night, whoever carries it hears the names of the three crews.',
      'La nuit, qui la porte entend les noms des trois équipages.',
    ],
  },
} as const satisfies {
  readonly name: Both;
  readonly wares: readonly GearKey[];
  readonly rare: GearKey;
  readonly compass: Readonly<Record<'name' | 'seen' | 'about' | 'hides', Both>>;
};

/** The spell that Oda keeps going, and what happened to a wrecker, as the fight stands. */
export const FIGHT = {
  spell: 'Bless',
  prone: ['Prone', 'À terre'],
} as const satisfies { readonly spell: string; readonly prone: Both };
