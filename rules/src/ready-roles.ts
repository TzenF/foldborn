import type { Both } from './foes.ts';
import type { ReadyGain, ReadyRole } from './ready.ts';

/** What most classes gain at the same levels. */
const BETTER: Both = ['Ability Score Improvement', 'Amélioration de caractéristiques'];
const BETTER_TEXT: Both = [
  '+2 to one ability or +1 to two, up to 20. Or a feat instead.',
  '+2 à une caractéristique ou +1 à deux, jusqu’à 20. Ou un don à la place.',
];
const EPIC: Both = ['Epic Boon', 'Faveur épique'];
const EPIC_TEXT: Both = [
  'An Epic Boon feat, or another feat.',
  'Un don de faveur épique, ou un autre don.',
];
const TWICE: Both = ['Extra Attack', 'Attaque supplémentaire'];
const TWICE_TEXT: Both = [
  'Two attacks instead of one with the Attack action.',
  'Deux attaques au lieu d’une avec l’action attaquer.',
];
const MASTERY: Both = ['Weapon Mastery', 'Maîtrise d’armes'];
const EVASION: Both = ['Evasion', 'Esquive totale'];
const EVASION_TEXT: Both = [
  'When a Dexterity save halves the damage: none if you succeed, half if you fail.',
  'Quand une sauvegarde de Dextérité réduit les dégâts de moitié : aucun si tu réussis, la moitié si tu rates.',
];
const SPELLS: Both = ['Spellcasting', 'Incantation'];
const EXPERT: Both = ['Expertise', 'Expertise'];

/** The levels where the abilities grow, and the last boon. */
function better(...levels: readonly number[]): readonly ReadyGain[] {
  return [...levels.map((level) => [level, BETTER, BETTER_TEXT] as const), [19, EPIC, EPIC_TEXT]];
}

const SIMPLE: Both = ['simple', 'courantes'];
const ALL_WEAPONS: Both = ['simple and martial', 'courantes et de guerre'];
const LIGHT: Both = ['light', 'légères'];
const MEDIUM: Both = ['light and medium, shields', 'légères et intermédiaires, boucliers'];
const HEAVY: Both = ['all, shields', 'toutes, boucliers'];
const NONE: Both = ['none', 'aucune'];

/** The twelve classes of the free rules. Shortened from the System Reference Document 5.2.1 (CC-BY-4.0). */
export const ROLES = {
  barbarian: {
    name: ['Barbarian', 'Barbare'],
    about: [
      'A fighter carried by rage, hard to bring down.',
      'Se bat porté par la rage, très dur à abattre.',
    ],
    hitDie: 12,
    saves: ['str', 'con'],
    skillCount: 2,
    skills: ['animalHandling', 'athletics', 'intimidation', 'nature', 'perception', 'survival'],
    weapons: ALL_WEAPONS,
    armor: MEDIUM,
    scores: [15, 13, 14, 10, 12, 8],
    casting: null,
    wears: { base: 10, dex: 10, plus: 'con' },
    kit: {
      items: [
        [1, 'Greataxe', 'Grande hache'],
        [4, 'Handaxe', 'Hachette'],
        [1, 'Explorer’s pack', 'Paquetage d’explorateur'],
      ],
      attacks: ['greataxe', 'handaxe'],
      gold: 15,
    },
    gains: [
      [
        1,
        ['Rage', 'Rage'],
        [
          'Bonus action, without heavy armor, 2 times (3 from level 3, 4 from 6, 5 from 12, 6 from 17); one comes back after a short rest, all after a long one. You resist bludgeoning, piercing and slashing damage, deal +2 damage with Strength (+3 from level 9, +4 from 16) and have advantage on Strength checks and saves. No spells. It goes on as long as you attack or use a bonus action.',
          'Action bonus, sans armure lourde, 2 fois (3 dès le niveau 3, 4 dès le 6, 5 dès le 12, 6 dès le 17) ; une revient après un repos court, toutes après un long. Tu résistes aux dégâts contondants, perforants et tranchants, fais +2 dégâts avec la Force (+3 dès le niveau 9, +4 dès le 16) et as l’avantage aux tests et sauvegardes de Force. Pas de sorts. Elle dure tant que tu attaques ou y passes une action bonus.',
        ],
      ],
      [
        1,
        ['Unarmored Defense', 'Défense sans armure'],
        [
          'Without armor, your AC is 10 + Dexterity + Constitution. A shield still counts.',
          'Sans armure, ta CA est de 10 + Dextérité + Constitution. Un bouclier compte en plus.',
        ],
      ],
      [
        1,
        MASTERY,
        [
          'You use the mastery of 2 kinds of melee weapons (3 from level 4, 4 from 10).',
          'Tu utilises la botte de 2 sortes d’armes de corps à corps (3 dès le niveau 4, 4 dès le 10).',
        ],
      ],
      [
        2,
        ['Danger Sense', 'Sens du danger'],
        ['Advantage on Dexterity saves.', 'Avantage aux sauvegardes de Dextérité.'],
      ],
      [
        2,
        ['Reckless Attack', 'Attaque téméraire'],
        [
          'On your turn, take advantage on your Strength attacks; until your next turn, attacks against you have advantage too.',
          'À ton tour, prends l’avantage à tes attaques de Force ; jusqu’à ton prochain tour, celles contre toi l’ont aussi.',
        ],
      ],
      [
        3,
        ['Primal Knowledge', 'Savoir primal'],
        [
          'One more skill from the list. In a rage, Acrobatics, Intimidation, Perception, Stealth and Survival can use Strength.',
          'Une compétence de plus dans la liste. En rage, Acrobaties, Discrétion, Intimidation, Perception et Survie peuvent utiliser la Force.',
        ],
      ],
      ...better(4, 8, 12, 16),
      [5, TWICE, TWICE_TEXT],
      [
        5,
        ['Fast Movement', 'Déplacement rapide'],
        ['+10 ft. of speed without heavy armor.', '+3 m de vitesse sans armure lourde.'],
      ],
      [
        7,
        ['Feral Instinct', 'Instinct sauvage'],
        ['Advantage on initiative.', 'Avantage à l’initiative.'],
      ],
      [
        7,
        ['Instinctive Pounce', 'Bond instinctif'],
        [
          'When you enter a rage, move up to half your speed.',
          'Quand tu entres en rage, déplace-toi de la moitié de ta vitesse.',
        ],
      ],
      [
        9,
        ['Brutal Strike', 'Frappe brutale'],
        [
          'Give up the advantage of a reckless attack: if it hits, +1d10 damage, and push the target 15 ft. or slow it by 15 ft.',
          'Renonce à l’avantage d’une attaque téméraire : si elle touche, +1d10 dégâts, et repousse la cible de 4,50 m ou ralentis-la de 4,50 m.',
        ],
      ],
      [
        11,
        ['Relentless Rage', 'Rage implacable'],
        [
          'At 0 hit points in a rage, a DC 10 Constitution save leaves you with twice your level (+5 to the DC each time until a rest).',
          'À 0 point de vie en rage, une sauvegarde de Constitution DD 10 t’en laisse deux fois ton niveau (+5 au DD à chaque fois, jusqu’à un repos).',
        ],
      ],
      [
        13,
        ['Improved Brutal Strike', 'Frappe brutale améliorée'],
        [
          'Two more effects: disadvantage on its next save and no opportunity attack, or +5 to the next attack of an ally against it. From level 17: +2d10 and two effects at once.',
          'Deux effets de plus : désavantage à sa prochaine sauvegarde et pas d’attaque d’opportunité, ou +5 à la prochaine attaque d’un allié contre elle. Dès le niveau 17 : +2d10 et deux effets à la fois.',
        ],
      ],
      [
        15,
        ['Persistent Rage', 'Rage persistante'],
        [
          'Your rage lasts 10 minutes by itself. Once per long rest, rolling initiative gives back all your rages.',
          'Ta rage dure 10 minutes toute seule. Une fois par repos long, l’initiative te rend toutes tes rages.',
        ],
      ],
      [
        18,
        ['Indomitable Might', 'Puissance indomptable'],
        [
          'A Strength check or save is never lower than your Strength score.',
          'Un test ou une sauvegarde de Force ne fait jamais moins que ta valeur de Force.',
        ],
      ],
      [
        20,
        ['Primal Champion', 'Champion primal'],
        [
          '+4 to Strength and Constitution, up to 25.',
          '+4 en Force et en Constitution, jusqu’à 25.',
        ],
      ],
    ],
  },
  bard: {
    name: ['Bard', 'Barde'],
    about: [
      'Inspires the others and casts spells through music and words.',
      'Inspire les autres et lance des sorts par la musique et les mots.',
    ],
    hitDie: 8,
    saves: ['dex', 'cha'],
    skillCount: 3,
    skills: 'any',
    weapons: SIMPLE,
    armor: LIGHT,
    tools: ['3 musical instruments of your choice', '3 instruments de musique au choix'],
    scores: [8, 14, 12, 13, 10, 15],
    casting: 'bard',
    wears: { base: 11, dex: 10 },
    kit: {
      items: [
        [1, 'Leather armor', 'Armure de cuir'],
        [2, 'Dagger', 'Dague'],
        [1, 'Musical instrument', 'Instrument de musique'],
        [1, 'Entertainer’s pack', 'Paquetage d’artiste'],
      ],
      attacks: ['dagger'],
      gold: 19,
    },
    gains: [
      [
        1,
        ['Bardic Inspiration', 'Inspiration bardique'],
        [
          'Bonus action: a creature within 60 ft. gets a d6 (d8 from level 5, d10 from 10, d12 from 15) to add, within the hour, to a failed d20 roll. As many times as your Charisma modifier per long rest.',
          'Action bonus : une créature à 18 m reçoit un d6 (d8 dès le niveau 5, d10 dès le 10, d12 dès le 15) à ajouter, dans l’heure, à un jet de d20 raté. Autant de fois que ton modificateur de Charisme par repos long.',
        ],
      ],
      [
        1,
        SPELLS,
        [
          'You cast bard spells with Charisma. An instrument serves as your focus. At each level, you may change one spell.',
          'Tu lances les sorts de barde avec le Charisme. Un instrument te sert de focaliseur. À chaque niveau, tu peux changer un sort.',
        ],
      ],
      [
        2,
        EXPERT,
        [
          'Double your proficiency bonus in two of your skills, and two more at level 9.',
          'Double ton bonus de maîtrise dans deux de tes compétences, et deux de plus au niveau 9.',
        ],
      ],
      [
        2,
        ['Jack of All Trades', 'Touche-à-tout'],
        [
          'Add half your proficiency bonus to the skills you are not trained in.',
          'Ajoute la moitié de ton bonus de maîtrise aux compétences que tu ne maîtrises pas.',
        ],
      ],
      ...better(4, 8, 12, 16),
      [
        5,
        ['Font of Inspiration', 'Source d’inspiration'],
        [
          'Your inspirations also come back after a short rest, or one for a spell slot.',
          'Tes inspirations reviennent aussi après un repos court, ou une contre un emplacement de sort.',
        ],
      ],
      [
        7,
        ['Countercharm', 'Contre-charme'],
        [
          'Reaction: someone within 30 ft. who fails a save against being charmed or frightened rolls it again with advantage.',
          'Réaction : quelqu’un à 9 m qui rate une sauvegarde contre un charme ou la peur la relance avec avantage.',
        ],
      ],
      [
        10,
        ['Magical Secrets', 'Secrets magiques'],
        [
          'Your new spells can come from the bard, cleric, druid and wizard lists.',
          'Tes nouveaux sorts peuvent venir des listes de barde, de clerc, de druide et de magicien.',
        ],
      ],
      [
        18,
        ['Superior Inspiration', 'Inspiration supérieure'],
        [
          'When you roll initiative, you have at least two inspirations.',
          'Quand tu lances l’initiative, tu as au moins deux inspirations.',
        ],
      ],
      [
        20,
        ['Words of Creation', 'Mots de la création'],
        [
          'Power Word Heal and Power Word Kill are always prepared and can reach a second creature within 10 ft. of the first.',
          'Mot de pouvoir guérisseur et Mot de pouvoir mortel sont toujours préparés et touchent aussi une deuxième créature à 3 m de la première.',
        ],
      ],
    ],
  },
  cleric: {
    name: ['Cleric', 'Clerc'],
    about: [
      'Heals, protects and strikes in the name of a god.',
      'Soigne, protège et frappe au nom d’un dieu.',
    ],
    hitDie: 8,
    saves: ['wis', 'cha'],
    skillCount: 2,
    skills: ['history', 'insight', 'medicine', 'persuasion', 'religion'],
    weapons: SIMPLE,
    armor: MEDIUM,
    scores: [14, 8, 13, 10, 15, 12],
    casting: 'cleric',
    wears: { base: 15, dex: 2 },
    kit: {
      items: [
        [1, 'Chain shirt', 'Chemise de mailles'],
        [1, 'Shield', 'Bouclier'],
        [1, 'Mace', 'Masse d’armes'],
        [1, 'Holy symbol', 'Symbole sacré'],
        [1, 'Priest’s pack', 'Paquetage d’ecclésiastique'],
      ],
      attacks: ['mace'],
      gold: 7,
    },
    gains: [
      [
        1,
        SPELLS,
        [
          'You cast cleric spells with Wisdom. A holy symbol serves as your focus. After a long rest, you may change your spells.',
          'Tu lances les sorts de clerc avec la Sagesse. Un symbole sacré te sert de focaliseur. Après un repos long, tu peux changer tes sorts.',
        ],
      ],
      [
        1,
        ['Divine Order', 'Ordre divin'],
        [
          'Choose. Protector: martial weapons and heavy armor. Thaumaturge: one more cantrip, and Wisdom added to Arcana and Religion.',
          'Choisis. Protecteur : armes de guerre et armures lourdes. Thaumaturge : un tour de magie de plus, et la Sagesse ajoutée à Arcanes et Religion.',
        ],
      ],
      [
        2,
        ['Channel Divinity', 'Conduit divin'],
        [
          '2 times (3 from level 6, 4 from 18); one comes back after a short rest, all after a long one. Divine Spark: 1d8 + Wisdom healed or dealt within 30 ft. (Constitution for half); 2d8 from level 7, 3d8 from 13, 4d8 from 18. Turn Undead: the undead within 30 ft. who fail a Wisdom save flee for 1 minute.',
          '2 fois (3 dès le niveau 6, 4 dès le 18) ; un revient après un repos court, tous après un long. Étincelle divine : 1d8 + Sagesse en soins ou en dégâts à 9 m (Constitution pour la moitié) ; 2d8 dès le niveau 7, 3d8 dès le 13, 4d8 dès le 18. Renvoi des morts-vivants : à 9 m, ceux qui ratent une sauvegarde de Sagesse fuient 1 minute.',
        ],
      ],
      ...better(4, 8, 12, 16),
      [
        5,
        ['Sear Undead', 'Brûlure des morts-vivants'],
        [
          'The undead you turn also take as many d8 of radiant damage as your Wisdom modifier.',
          'Les morts-vivants que tu renvoies subissent aussi autant de d8 dégâts radiants que ton modificateur de Sagesse.',
        ],
      ],
      [
        7,
        ['Blessed Strikes', 'Frappes bénies'],
        [
          'Choose. Once per turn, +1d8 necrotic or radiant damage with a weapon (2d8 from level 14); or Wisdom added to the damage of your cantrips.',
          'Choisis. Une fois par tour, +1d8 dégâts nécrotiques ou radiants avec une arme (2d8 dès le niveau 14) ; ou la Sagesse ajoutée aux dégâts de tes tours de magie.',
        ],
      ],
      [
        10,
        ['Divine Intervention', 'Intervention divine'],
        [
          'Once per long rest, cast a cleric spell of level 5 or lower without a slot or components.',
          'Une fois par repos long, lance un sort de clerc de niveau 5 au plus, sans emplacement ni composants.',
        ],
      ],
      [
        20,
        ['Greater Divine Intervention', 'Intervention divine supérieure'],
        [
          'Your divine intervention can be a Wish; then wait 2d4 long rests.',
          'Ton intervention divine peut être un Souhait ; attends ensuite 2d4 repos longs.',
        ],
      ],
    ],
  },
  druid: {
    name: ['Druid', 'Druide'],
    about: [
      'Casts the spells of nature and turns into animals.',
      'Lance les sorts de la nature et se change en animal.',
    ],
    hitDie: 8,
    saves: ['int', 'wis'],
    skillCount: 2,
    skills: [
      'animalHandling',
      'arcana',
      'insight',
      'medicine',
      'nature',
      'perception',
      'religion',
      'survival',
    ],
    weapons: SIMPLE,
    armor: ['light, shields', 'légères, boucliers'],
    tools: ['herbalism kit', 'matériel d’herboriste'],
    scores: [8, 12, 14, 13, 15, 10],
    casting: 'druid',
    wears: { base: 13, dex: 10 },
    kit: {
      items: [
        [1, 'Leather armor', 'Armure de cuir'],
        [1, 'Shield', 'Bouclier'],
        [1, 'Sickle', 'Serpe'],
        [1, 'Druidic focus (quarterstaff)', 'Focaliseur druidique (bâton)'],
        [1, 'Explorer’s pack', 'Paquetage d’explorateur'],
        [1, 'Herbalism kit', 'Matériel d’herboriste'],
      ],
      attacks: ['sickle', 'quarterstaff'],
      gold: 9,
    },
    gains: [
      [
        1,
        SPELLS,
        [
          'You cast druid spells with Wisdom. After a long rest, you may change your spells.',
          'Tu lances les sorts de druide avec la Sagesse. Après un repos long, tu peux changer tes sorts.',
        ],
      ],
      [
        1,
        ['Druidic', 'Druidique'],
        [
          'You know the secret language of druids, and Speak with Animals is always prepared.',
          'Tu connais la langue secrète des druides, et Communication avec les animaux est toujours préparé.',
        ],
      ],
      [
        1,
        ['Primal Order', 'Ordre primal'],
        [
          'Choose. Magician: one more cantrip, and Wisdom added to Arcana and Nature. Warden: martial weapons and medium armor.',
          'Choisis. Mage : un tour de magie de plus, et la Sagesse ajoutée à Arcanes et Nature. Gardien : armes de guerre et armures intermédiaires.',
        ],
      ],
      [
        2,
        ['Wild Shape', 'Forme sauvage'],
        [
          'Bonus action, 2 times (3 from level 6, 4 from 17): become a beast you know, for half your level in hours, with your level in temporary hit points. 4 forms of challenge rating 1/4, without flight; 6 forms of 1/2 at level 4; 8 forms of 1, with flight, at level 8. One comes back after a short rest, all after a long one.',
          'Action bonus, 2 fois (3 dès le niveau 6, 4 dès le 17) : deviens une bête que tu connais, pendant la moitié de ton niveau en heures, avec ton niveau en points de vie temporaires. 4 formes de niveau de danger 1/4, sans vol ; 6 formes de 1/2 au niveau 4 ; 8 formes de 1, avec vol, au niveau 8. Une revient après un repos court, toutes après un long.',
        ],
      ],
      [
        2,
        ['Wild Companion', 'Compagnon sauvage'],
        [
          'For a spell slot or a wild shape, cast Find Familiar without components; it leaves after a long rest.',
          'Contre un emplacement de sort ou une forme sauvage, lance Appel de familier sans composants ; il repart après un repos long.',
        ],
      ],
      ...better(4, 8, 12, 16),
      [
        5,
        ['Wild Resurgence', 'Regain sauvage'],
        [
          'Once per turn, with no wild shape left, trade a spell slot for one. Once per long rest, trade a wild shape for a level 1 slot.',
          'Une fois par tour, sans forme sauvage restante, échange un emplacement contre une. Une fois par repos long, échange une forme sauvage contre un emplacement de niveau 1.',
        ],
      ],
      [
        7,
        ['Elemental Fury', 'Furie élémentaire'],
        [
          'Choose. Wisdom added to the damage of your cantrips (and +300 ft. of range from level 15); or, once per turn, +1d8 cold, fire, lightning or thunder damage (2d8 from level 15).',
          'Choisis. La Sagesse ajoutée aux dégâts de tes tours de magie (et +90 m de portée dès le niveau 15) ; ou, une fois par tour, +1d8 dégâts de froid, de feu, de foudre ou de tonnerre (2d8 dès le niveau 15).',
        ],
      ],
      [
        18,
        ['Beast Spells', 'Sorts de bête'],
        [
          'You can cast spells in beast form, except those with costly components.',
          'Tu peux lancer des sorts sous forme de bête, sauf ceux dont les composants coûtent cher.',
        ],
      ],
      [
        20,
        ['Archdruid', 'Archidruide'],
        [
          'Initiative gives back a wild shape if you have none. Wild shapes can become a spell slot, two levels each, once per long rest. You age ten times slower.',
          'L’initiative te rend une forme sauvage si tu n’en as plus. Tes formes sauvages peuvent devenir un emplacement, deux niveaux chacune, une fois par repos long. Tu vieillis dix fois moins vite.',
        ],
      ],
    ],
  },
  fighter: {
    name: ['Fighter', 'Guerrier'],
    about: [
      'Master of every weapon and every armor.',
      'Maîtrise toutes les armes et toutes les armures.',
    ],
    hitDie: 10,
    saves: ['str', 'con'],
    skillCount: 2,
    skills: [
      'acrobatics',
      'animalHandling',
      'athletics',
      'history',
      'insight',
      'intimidation',
      'persuasion',
      'perception',
      'survival',
    ],
    weapons: ALL_WEAPONS,
    armor: HEAVY,
    scores: [15, 14, 13, 8, 10, 12],
    casting: null,
    wears: { base: 16, dex: 0 },
    kit: {
      items: [
        [1, 'Chain mail', 'Cotte de mailles'],
        [1, 'Greatsword', 'Épée à deux mains'],
        [1, 'Flail', 'Fléau'],
        [8, 'Javelin', 'Javeline'],
        [1, 'Dungeoneer’s pack', 'Paquetage d’exploration souterraine'],
      ],
      attacks: ['greatsword', 'flail', 'javelin'],
      gold: 4,
    },
    gains: [
      [
        1,
        ['Fighting Style', 'Style de combat'],
        [
          'Choose, and change at any level. Archery: +2 to ranged attacks. Defense: +1 AC in armor. Great Weapon: with two hands, 1s and 2s on the damage dice count as 3. Two-Weapon: your modifier added to the second weapon.',
          'Choisis, et change à chaque niveau. Archerie : +2 aux attaques à distance. Défense : +1 à la CA en armure. Arme à deux mains : les 1 et les 2 des dés de dégâts comptent pour 3. Deux armes : ton modificateur ajouté à la deuxième arme.',
        ],
      ],
      [
        1,
        ['Second Wind', 'Second souffle'],
        [
          'Bonus action: regain 1d10 + your level in hit points. 2 times (3 from level 4, 4 from 10); one comes back after a short rest, all after a long one.',
          'Action bonus : récupère 1d10 + ton niveau en points de vie. 2 fois (3 dès le niveau 4, 4 dès le 10) ; un revient après un repos court, tous après un long.',
        ],
      ],
      [
        1,
        MASTERY,
        [
          'You use the mastery of 3 kinds of weapons (4 from level 4, 5 from 10, 6 from 16).',
          'Tu utilises la botte de 3 sortes d’armes (4 dès le niveau 4, 5 dès le 10, 6 dès le 16).',
        ],
      ],
      [
        2,
        ['Action Surge', 'Sursaut d’action'],
        [
          'One more action on your turn, except magic. Once per rest, twice from level 17.',
          'Une action de plus à ton tour, sauf de magie. Une fois par repos, deux dès le niveau 17.',
        ],
      ],
      [
        2,
        ['Tactical Mind', 'Esprit tactique'],
        [
          'Spend a second wind to add 1d10 to a failed check; it is not spent if the check still fails.',
          'Dépense un second souffle pour ajouter 1d10 à un test raté ; il n’est pas perdu si le test rate encore.',
        ],
      ],
      ...better(4, 6, 8, 12, 14, 16),
      [5, TWICE, TWICE_TEXT],
      [
        5,
        ['Tactical Shift', 'Repli tactique'],
        [
          'With your second wind, move half your speed without opportunity attacks.',
          'Avec ton second souffle, déplace-toi de la moitié de ta vitesse sans attaque d’opportunité.',
        ],
      ],
      [
        9,
        ['Indomitable', 'Inflexible'],
        [
          'Reroll a failed save, adding your level. Once per long rest (2 from level 13, 3 from 17).',
          'Relance une sauvegarde ratée en ajoutant ton niveau. Une fois par repos long (2 dès le niveau 13, 3 dès le 17).',
        ],
      ],
      [
        9,
        ['Tactical Master', 'Maître tacticien'],
        [
          'Replace the mastery of your weapon with pushing, sapping or slowing.',
          'Remplace la botte de ton arme par repousser, affaiblir ou ralentir.',
        ],
      ],
      [
        11,
        ['Two Extra Attacks', 'Deux attaques supplémentaires'],
        ['Three attacks with the Attack action.', 'Trois attaques avec l’action attaquer.'],
      ],
      [
        13,
        ['Studied Attacks', 'Attaques étudiées'],
        [
          'When you miss a creature, you have advantage on your next attack against it.',
          'Quand tu rates une créature, tu as l’avantage à ta prochaine attaque contre elle.',
        ],
      ],
      [
        20,
        ['Three Extra Attacks', 'Trois attaques supplémentaires'],
        ['Four attacks with the Attack action.', 'Quatre attaques avec l’action attaquer.'],
      ],
    ],
  },
  monk: {
    name: ['Monk', 'Moine'],
    about: [
      'Fights bare-handed, faster than everyone.',
      'Se bat à mains nues, plus vite que tout le monde.',
    ],
    hitDie: 8,
    saves: ['str', 'dex'],
    skillCount: 2,
    skills: ['acrobatics', 'athletics', 'history', 'insight', 'religion', 'stealth'],
    weapons: ['simple, light martial', 'courantes, de guerre légères'],
    armor: NONE,
    tools: [
      'one artisan’s tool or musical instrument',
      'un outil d’artisan ou un instrument de musique',
    ],
    scores: [12, 15, 13, 10, 14, 8],
    casting: null,
    wears: { base: 10, dex: 10, plus: 'wis' },
    kit: {
      items: [
        [1, 'Spear', 'Lance'],
        [5, 'Dagger', 'Dague'],
        [1, 'Artisan’s tools or instrument', 'Outils d’artisan ou instrument'],
        [1, 'Explorer’s pack', 'Paquetage d’explorateur'],
      ],
      attacks: ['fist', 'monkSpear', 'dagger'],
      gold: 11,
    },
    gains: [
      [
        1,
        ['Martial Arts', 'Arts martiaux'],
        [
          'Without armor or shield: your fists and monk weapons use Dexterity and deal 1d6 (1d8 from level 5, 1d10 from 11, 1d12 from 17). A bare-handed strike as a bonus action.',
          'Sans armure ni bouclier : tes mains nues et tes armes de moine utilisent la Dextérité et font 1d6 (1d8 dès le niveau 5, 1d10 dès le 11, 1d12 dès le 17). Une attaque à mains nues par une action bonus.',
        ],
      ],
      [
        1,
        ['Unarmored Defense', 'Défense sans armure'],
        [
          'Without armor or shield, your AC is 10 + Dexterity + Wisdom.',
          'Sans armure ni bouclier, ta CA est de 10 + Dextérité + Sagesse.',
        ],
      ],
      [
        2,
        ['Monk’s Focus', 'Crédo du moine'],
        [
          'As many focus points as your level, back after a rest. For 1 point and a bonus action: two bare-handed strikes; or disengage and dodge; or disengage and dash. Without points: disengage or dash.',
          'Autant de points de crédo que ton niveau, rendus par un repos. Contre 1 point et une action bonus : deux attaques à mains nues ; ou se désengager et esquiver ; ou se désengager et foncer. Sans point : se désengager ou foncer.',
        ],
      ],
      [
        2,
        ['Unarmored Movement', 'Déplacement sans armure'],
        [
          '+10 ft. of speed without armor or shield (+15 from level 6, +20 from 10, +25 from 14, +30 from 18).',
          '+3 m de vitesse sans armure ni bouclier (+4,50 m dès le niveau 6, +6 m dès le 10, +7,50 m dès le 14, +9 m dès le 18).',
        ],
      ],
      [
        2,
        ['Uncanny Metabolism', 'Métabolisme surprenant'],
        [
          'Once per long rest, initiative gives back all your focus points, and your level + a martial arts die in hit points.',
          'Une fois par repos long, l’initiative te rend tous tes points de crédo, et ton niveau + un dé d’arts martiaux en points de vie.',
        ],
      ],
      [
        3,
        ['Deflect Attacks', 'Parade d’attaques'],
        [
          'Reaction: reduce the bludgeoning, piercing or slashing damage of an attack by 1d10 + Dexterity + your level. At 0, 1 focus point sends it back.',
          'Réaction : réduis les dégâts contondants, perforants ou tranchants d’une attaque de 1d10 + Dextérité + ton niveau. À 0, 1 point de crédo la renvoie.',
        ],
      ],
      ...better(4, 8, 12, 16),
      [
        4,
        ['Slow Fall', 'Chute ralentie'],
        [
          'Reaction: reduce the damage of a fall by five times your level.',
          'Réaction : réduis les dégâts d’une chute de cinq fois ton niveau.',
        ],
      ],
      [5, TWICE, TWICE_TEXT],
      [
        5,
        ['Stunning Strike', 'Frappe étourdissante'],
        [
          'Once per turn, for 1 focus point: the creature you hit makes a Constitution save or is stunned until your next turn. If it succeeds, its speed is halved and the next attack against it has advantage.',
          'Une fois par tour, contre 1 point de crédo : la créature touchée réussit une sauvegarde de Constitution ou est étourdie jusqu’à ton prochain tour. Si elle réussit, sa vitesse est divisée par deux et la prochaine attaque contre elle a l’avantage.',
        ],
      ],
      [
        6,
        ['Empowered Strikes', 'Frappes renforcées'],
        [
          'Your bare-handed strikes can deal force damage.',
          'Tes attaques à mains nues peuvent faire des dégâts de force.',
        ],
      ],
      [7, EVASION, EVASION_TEXT],
      [
        9,
        ['Acrobatic Movement', 'Déplacement acrobatique'],
        [
          'On your turn, run along walls and over liquids.',
          'À ton tour, cours sur les murs et sur les liquides.',
        ],
      ],
      [
        10,
        ['Heightened Focus', 'Crédo intensifié'],
        [
          'For 1 point: three bare-handed strikes instead of two; the dodge also gives two martial arts dice of temporary hit points; the dash can take a willing creature along.',
          'Contre 1 point : trois attaques à mains nues au lieu de deux ; esquiver donne aussi deux dés d’arts martiaux en points de vie temporaires ; foncer peut emmener une créature consentante.',
        ],
      ],
      [
        10,
        ['Self-Restoration', 'Rétablissement'],
        [
          'At the end of your turn, stop being charmed, frightened or poisoned. You no longer suffer from hunger or thirst.',
          'À la fin de ton tour, cesse d’être charmé, effrayé ou empoisonné. Tu ne souffres plus de la faim ni de la soif.',
        ],
      ],
      [
        13,
        ['Deflect Energy', 'Parade d’énergie'],
        [
          'Deflect Attacks works against every type of damage.',
          'Parade d’attaques marche contre tous les types de dégâts.',
        ],
      ],
      [
        14,
        ['Disciplined Survivor', 'Survivant discipliné'],
        [
          'You are proficient in all saves, and can reroll a failed one for 1 focus point.',
          'Tu maîtrises toutes les sauvegardes, et peux en relancer une ratée contre 1 point de crédo.',
        ],
      ],
      [
        15,
        ['Perfect Focus', 'Crédo parfait'],
        [
          'When you roll initiative, you have at least 4 focus points.',
          'Quand tu lances l’initiative, tu as au moins 4 points de crédo.',
        ],
      ],
      [
        18,
        ['Superior Defense', 'Défense supérieure'],
        [
          'For 3 focus points, resist all damage except force for 1 minute.',
          'Contre 3 points de crédo, résiste à tous les dégâts sauf de force pendant 1 minute.',
        ],
      ],
      [
        20,
        ['Body and Mind', 'Corps et esprit'],
        ['+4 to Dexterity and Wisdom, up to 25.', '+4 en Dextérité et en Sagesse, jusqu’à 25.'],
      ],
    ],
  },
  paladin: {
    name: ['Paladin', 'Paladin'],
    about: [
      'A knight bound by an oath, who heals and strikes with light.',
      'Un chevalier lié par un serment, qui soigne et frappe avec la lumière.',
    ],
    hitDie: 10,
    saves: ['wis', 'cha'],
    skillCount: 2,
    skills: ['athletics', 'insight', 'intimidation', 'medicine', 'persuasion', 'religion'],
    weapons: ALL_WEAPONS,
    armor: HEAVY,
    scores: [15, 10, 13, 8, 12, 14],
    casting: 'paladin',
    wears: { base: 18, dex: 0 },
    kit: {
      items: [
        [1, 'Chain mail', 'Cotte de mailles'],
        [1, 'Shield', 'Bouclier'],
        [1, 'Longsword', 'Épée longue'],
        [6, 'Javelin', 'Javeline'],
        [1, 'Holy symbol', 'Symbole sacré'],
        [1, 'Priest’s pack', 'Paquetage d’ecclésiastique'],
      ],
      attacks: ['longsword', 'javelin'],
      gold: 9,
    },
    gains: [
      [
        1,
        ['Lay On Hands', 'Imposition des mains'],
        [
          'Bonus action: give back hit points by touch, from a reserve of five times your level per long rest. Spending 5 cures poison.',
          'Action bonus : rends des points de vie en touchant, dans une réserve de cinq fois ton niveau par repos long. En dépenser 5 guérit un empoisonnement.',
        ],
      ],
      [
        1,
        SPELLS,
        [
          'You cast paladin spells with Charisma. A holy symbol serves as your focus. After a long rest, you may change one spell.',
          'Tu lances les sorts de paladin avec le Charisme. Un symbole sacré te sert de focaliseur. Après un repos long, tu peux changer un sort.',
        ],
      ],
      [
        1,
        MASTERY,
        ['You use the mastery of 2 kinds of weapons.', 'Tu utilises la botte de 2 sortes d’armes.'],
      ],
      [
        2,
        ['Fighting Style', 'Style de combat'],
        [
          'Choose. Archery: +2 to ranged attacks. Defense: +1 AC in armor. Great Weapon: with two hands, 1s and 2s on the damage dice count as 3. Two-Weapon: your modifier added to the second weapon. Or two cleric cantrips, cast with Charisma.',
          'Choisis. Archerie : +2 aux attaques à distance. Défense : +1 à la CA en armure. Arme à deux mains : les 1 et les 2 des dés de dégâts comptent pour 3. Deux armes : ton modificateur ajouté à la deuxième arme. Ou deux tours de magie de clerc, lancés avec le Charisme.',
        ],
      ],
      [
        2,
        ['Paladin’s Smite', 'Châtiment de paladin'],
        [
          'Divine Smite is always prepared, and free once per long rest.',
          'Châtiment divin est toujours préparé, et gratuit une fois par repos long.',
        ],
      ],
      [
        3,
        ['Channel Divinity', 'Conduit divin'],
        [
          '2 times (3 from level 11); one comes back after a short rest, all after a long one. Divine Sense: for 10 minutes, know where celestials, fiends and undead are within 60 ft.',
          '2 fois (3 dès le niveau 11) ; un revient après un repos court, tous après un long. Sens divin : pendant 10 minutes, sache où sont les célestes, les fiélons et les morts-vivants à 18 m.',
        ],
      ],
      ...better(4, 8, 12, 16),
      [5, TWICE, TWICE_TEXT],
      [
        5,
        ['Faithful Steed', 'Fidèle destrier'],
        [
          'Find Steed is always prepared, and free once per long rest.',
          'Appel de destrier est toujours préparé, et gratuit une fois par repos long.',
        ],
      ],
      [
        6,
        ['Aura of Protection', 'Aura de protection'],
        [
          'Within 10 ft., you and your allies add your Charisma modifier to all saves (at least +1). 30 ft. from level 18.',
          'À 3 m, toi et tes alliés ajoutez ton modificateur de Charisme à toutes vos sauvegardes (+1 au moins). 9 m dès le niveau 18.',
        ],
      ],
      [
        9,
        ['Abjure Foes', 'Abjuration des ennemis'],
        [
          'For a channel divinity, as many creatures as your Charisma modifier, within 60 ft., make a Wisdom save or are frightened for 1 minute, and only move, act or use a bonus action.',
          'Contre un conduit divin, autant de créatures que ton modificateur de Charisme, à 18 m, réussissent une sauvegarde de Sagesse ou sont effrayées 1 minute, et ne font plus que bouger, agir ou une action bonus.',
        ],
      ],
      [
        10,
        ['Aura of Courage', 'Aura de courage'],
        [
          'In your aura, you and your allies cannot be frightened.',
          'Dans ton aura, toi et tes alliés ne pouvez pas être effrayés.',
        ],
      ],
      [
        11,
        ['Radiant Strikes', 'Frappes radieuses'],
        [
          'Your melee and bare-handed hits deal +1d8 radiant damage.',
          'Tes coups au corps à corps et à mains nues font +1d8 dégâts radiants.',
        ],
      ],
      [
        14,
        ['Restoring Touch', 'Toucher réparateur'],
        [
          'Lay On Hands also ends being blinded, charmed, deafened, frightened, paralyzed or stunned, for 5 hit points each.',
          'Imposition des mains enlève aussi aveuglé, charmé, assourdi, effrayé, paralysé ou étourdi, contre 5 points de vie chacun.',
        ],
      ],
    ],
  },
  ranger: {
    name: ['Ranger', 'Rôdeur'],
    about: ['Tracks, shoots and knows the wild.', 'Piste, tire à l’arc et connaît la nature.'],
    hitDie: 10,
    saves: ['str', 'dex'],
    skillCount: 3,
    skills: [
      'animalHandling',
      'athletics',
      'insight',
      'investigation',
      'nature',
      'perception',
      'stealth',
      'survival',
    ],
    weapons: ALL_WEAPONS,
    armor: MEDIUM,
    scores: [12, 15, 13, 8, 14, 10],
    casting: 'ranger',
    wears: { base: 12, dex: 10 },
    kit: {
      items: [
        [1, 'Studded leather armor', 'Armure de cuir clouté'],
        [1, 'Scimitar', 'Cimeterre'],
        [1, 'Shortsword', 'Épée courte'],
        [1, 'Longbow', 'Arc long'],
        [20, 'Arrow', 'Flèche'],
        [1, 'Quiver', 'Carquois'],
        [1, 'Druidic focus (mistletoe)', 'Focaliseur druidique (gui)'],
        [1, 'Explorer’s pack', 'Paquetage d’explorateur'],
      ],
      attacks: ['longbow', 'scimitar', 'shortsword'],
      gold: 7,
    },
    gains: [
      [
        1,
        SPELLS,
        [
          'You cast ranger spells with Wisdom. After a long rest, you may change one spell.',
          'Tu lances les sorts de rôdeur avec la Sagesse. Après un repos long, tu peux changer un sort.',
        ],
      ],
      [
        1,
        ['Favored Enemy', 'Ennemi juré'],
        [
          'Hunter’s Mark is always prepared, and free 2 times per long rest (3 from level 5, 4 from 9, 5 from 13, 6 from 17).',
          'Marque du chasseur est toujours préparé, et gratuit 2 fois par repos long (3 dès le niveau 5, 4 dès le 9, 5 dès le 13, 6 dès le 17).',
        ],
      ],
      [
        1,
        MASTERY,
        ['You use the mastery of 2 kinds of weapons.', 'Tu utilises la botte de 2 sortes d’armes.'],
      ],
      [
        2,
        ['Deft Explorer', 'Explorateur habile'],
        [
          'Double your proficiency bonus in one skill, and know two more languages.',
          'Double ton bonus de maîtrise dans une compétence, et connais deux langues de plus.',
        ],
      ],
      [
        2,
        ['Fighting Style', 'Style de combat'],
        [
          'Choose. Archery: +2 to ranged attacks. Defense: +1 AC in armor. Great Weapon: with two hands, 1s and 2s on the damage dice count as 3. Two-Weapon: your modifier added to the second weapon. Or two druid cantrips, cast with Wisdom.',
          'Choisis. Archerie : +2 aux attaques à distance. Défense : +1 à la CA en armure. Arme à deux mains : les 1 et les 2 des dés de dégâts comptent pour 3. Deux armes : ton modificateur ajouté à la deuxième arme. Ou deux tours de magie de druide, lancés avec la Sagesse.',
        ],
      ],
      ...better(4, 8, 12, 16),
      [5, TWICE, TWICE_TEXT],
      [
        6,
        ['Roving', 'Vagabondage'],
        [
          '+10 ft. of speed without heavy armor; you climb and swim at your speed.',
          '+3 m de vitesse sans armure lourde ; tu escalades et nages à ta vitesse.',
        ],
      ],
      [
        9,
        EXPERT,
        [
          'Double your proficiency bonus in two more skills.',
          'Double ton bonus de maîtrise dans deux compétences de plus.',
        ],
      ],
      [
        10,
        ['Tireless', 'Infatigable'],
        [
          'Action: 1d8 + Wisdom temporary hit points, as many times as your Wisdom modifier per long rest. A short rest removes one level of exhaustion.',
          'Action : 1d8 + Sagesse en points de vie temporaires, autant de fois que ton modificateur de Sagesse par repos long. Un repos court enlève un niveau d’épuisement.',
        ],
      ],
      [
        13,
        ['Relentless Hunter', 'Chasseur implacable'],
        [
          'Damage no longer breaks your concentration on Hunter’s Mark.',
          'Les dégâts ne brisent plus ta concentration sur Marque du chasseur.',
        ],
      ],
      [
        14,
        ['Nature’s Veil', 'Voile de la nature'],
        [
          'Bonus action: invisible until the end of your next turn, as many times as your Wisdom modifier per long rest.',
          'Action bonus : invisible jusqu’à la fin de ton prochain tour, autant de fois que ton modificateur de Sagesse par repos long.',
        ],
      ],
      [
        17,
        ['Precise Hunter', 'Chasseur précis'],
        [
          'Advantage on attacks against the creature you marked.',
          'Avantage aux attaques contre la créature que tu as marquée.',
        ],
      ],
      [
        18,
        ['Feral Senses', 'Sens sauvages'],
        ['Blindsight within 30 ft.', 'Vision aveugle à 9 m.'],
      ],
      [
        20,
        ['Foe Slayer', 'Tueur d’ennemis'],
        [
          'Hunter’s Mark deals 1d10 instead of 1d6.',
          'Marque du chasseur fait 1d10 au lieu de 1d6.',
        ],
      ],
    ],
  },
  rogue: {
    name: ['Rogue', 'Roublard'],
    about: [
      'Sneaks, picks locks and strikes where it hurts.',
      'Se faufile, crochète et frappe là où ça fait mal.',
    ],
    hitDie: 8,
    saves: ['dex', 'int'],
    skillCount: 4,
    skills: [
      'acrobatics',
      'athletics',
      'deception',
      'insight',
      'intimidation',
      'investigation',
      'perception',
      'persuasion',
      'sleightOfHand',
      'stealth',
    ],
    weapons: ['simple, finesse or light martial', 'courantes, de guerre légères ou de finesse'],
    armor: LIGHT,
    tools: ['thieves’ tools', 'outils de voleur'],
    scores: [12, 15, 13, 14, 10, 8],
    casting: null,
    wears: { base: 11, dex: 10 },
    kit: {
      items: [
        [1, 'Leather armor', 'Armure de cuir'],
        [2, 'Dagger', 'Dague'],
        [1, 'Shortsword', 'Épée courte'],
        [1, 'Shortbow', 'Arc court'],
        [20, 'Arrow', 'Flèche'],
        [1, 'Quiver', 'Carquois'],
        [1, 'Thieves’ tools', 'Outils de voleur'],
        [1, 'Burglar’s pack', 'Paquetage de cambrioleur'],
      ],
      attacks: ['shortsword', 'shortbow', 'dagger'],
      gold: 8,
    },
    gains: [
      [
        1,
        EXPERT,
        [
          'Double your proficiency bonus in two of your skills, and two more at level 6.',
          'Double ton bonus de maîtrise dans deux de tes compétences, et deux de plus au niveau 6.',
        ],
      ],
      [
        1,
        ['Sneak Attack', 'Attaque sournoise'],
        [
          'Once per turn, with a finesse or ranged weapon, +1d6 damage (one more d6 every two levels) if you have advantage, or if an ally is within 5 ft. of the target.',
          'Une fois par tour, avec une arme de finesse ou à distance, +1d6 dégâts (un d6 de plus tous les deux niveaux) si tu as l’avantage, ou si un allié est à 1,50 m de la cible.',
        ],
      ],
      [
        1,
        ['Thieves’ Cant', 'Argot des voleurs'],
        [
          'You know the thieves’ cant and one more language.',
          'Tu connais l’argot des voleurs et une langue de plus.',
        ],
      ],
      [
        1,
        MASTERY,
        ['You use the mastery of 2 kinds of weapons.', 'Tu utilises la botte de 2 sortes d’armes.'],
      ],
      [
        2,
        ['Cunning Action', 'Ruse'],
        [
          'Dash, disengage or hide as a bonus action.',
          'Foncer, se désengager ou se cacher par une action bonus.',
        ],
      ],
      [
        3,
        ['Steady Aim', 'Visée'],
        [
          'Bonus action, if you have not moved: advantage on your next attack this turn, and you do not move.',
          'Action bonus, si tu n’as pas bougé : avantage à ta prochaine attaque du tour, et tu ne bouges plus.',
        ],
      ],
      ...better(4, 8, 10, 12, 16),
      [
        5,
        ['Cunning Strike', 'Frappe rusée'],
        [
          'Give up 1d6 of sneak attack to poison the target (Constitution, needs a poisoner’s kit), trip it (Dexterity, Large or smaller), or move half your speed without opportunity attacks. Two effects at once from level 11.',
          'Renonce à 1d6 d’attaque sournoise pour empoisonner la cible (Constitution, demande un matériel d’empoisonneur), la faire tomber (Dextérité, Grande au plus), ou te déplacer de la moitié de ta vitesse sans attaque d’opportunité. Deux effets à la fois dès le niveau 11.',
        ],
      ],
      [
        5,
        ['Uncanny Dodge', 'Esquive instinctive'],
        [
          'Reaction: halve the damage of an attack from someone you see.',
          'Réaction : divise par deux les dégâts d’une attaque de quelqu’un que tu vois.',
        ],
      ],
      [7, EVASION, EVASION_TEXT],
      [
        7,
        ['Reliable Talent', 'Talent fiable'],
        [
          'In your skills and tools, a die of 9 or less counts as 10.',
          'Dans tes compétences et tes outils, un dé de 9 ou moins compte pour 10.',
        ],
      ],
      [
        14,
        ['Devious Strikes', 'Frappes déloyales'],
        [
          'Three more cunning strikes: daze (2d6, Constitution), knock out (6d6, Constitution), blind (3d6, Dexterity).',
          'Trois frappes rusées de plus : hébéter (2d6, Constitution), assommer (6d6, Constitution), aveugler (3d6, Dextérité).',
        ],
      ],
      [
        15,
        ['Slippery Mind', 'Esprit fuyant'],
        [
          'You are proficient in Wisdom and Charisma saves.',
          'Tu maîtrises les sauvegardes de Sagesse et de Charisme.',
        ],
      ],
      [
        18,
        ['Elusive', 'Insaisissable'],
        ['No attack has advantage against you.', 'Aucune attaque n’a l’avantage contre toi.'],
      ],
      [
        20,
        ['Stroke of Luck', 'Coup de chance'],
        [
          'Once per rest, turn a failed d20 into a 20.',
          'Une fois par repos, change un d20 raté en 20.',
        ],
      ],
    ],
  },
  sorcerer: {
    name: ['Sorcerer', 'Ensorceleur'],
    about: [
      'Carries magic in the blood and bends it at will.',
      'Porte la magie dans le sang et la plie à sa volonté.',
    ],
    hitDie: 6,
    saves: ['con', 'cha'],
    skillCount: 2,
    skills: ['arcana', 'deception', 'insight', 'intimidation', 'persuasion', 'religion'],
    weapons: SIMPLE,
    armor: NONE,
    scores: [10, 13, 14, 8, 12, 15],
    casting: 'sorcerer',
    wears: { base: 10, dex: 10 },
    kit: {
      items: [
        [1, 'Spear', 'Lance'],
        [2, 'Dagger', 'Dague'],
        [1, 'Arcane focus (crystal)', 'Focaliseur arcanique (cristal)'],
        [1, 'Dungeoneer’s pack', 'Paquetage d’exploration souterraine'],
      ],
      attacks: ['spear', 'dagger'],
      gold: 28,
    },
    gains: [
      [
        1,
        SPELLS,
        [
          'You cast sorcerer spells with Charisma. An arcane focus serves you. At each level, you may change one spell.',
          'Tu lances les sorts d’ensorceleur avec le Charisme. Un focaliseur arcanique te sert. À chaque niveau, tu peux changer un sort.',
        ],
      ],
      [
        1,
        ['Innate Sorcery', 'Sorcellerie innée'],
        [
          'Bonus action, 2 times per long rest: for 1 minute, +1 to your spell DC and advantage on spell attacks.',
          'Action bonus, 2 fois par repos long : pendant 1 minute, +1 au DD de tes sorts et l’avantage à tes attaques de sort.',
        ],
      ],
      [
        2,
        ['Font of Magic', 'Source de magie'],
        [
          'As many sorcery points as your level, back after a long rest. They can become slots, and slots can become points.',
          'Autant de points de sorcellerie que ton niveau, rendus par un repos long. Ils peuvent devenir des emplacements, et l’inverse.',
        ],
      ],
      [
        2,
        ['Metamagic', 'Métamagie'],
        [
          'Choose 2 ways to change your spells for sorcery points (4 from level 10, 6 from 17): careful, distant, empowered, extended, heightened, quickened, seeking, subtle, transmuted, twinned.',
          'Choisis 2 façons de changer tes sorts contre des points de sorcellerie (4 dès le niveau 10, 6 dès le 17) : prudent, distant, renforcé, étendu, intensifié, accéléré, chercheur, subtil, transmuté, jumeau.',
        ],
      ],
      ...better(4, 8, 12, 16),
      [
        5,
        ['Sorcerous Restoration', 'Regain de sorcellerie'],
        [
          'Once per long rest, a short rest gives back sorcery points, up to half your level.',
          'Une fois par repos long, un repos court te rend des points de sorcellerie, jusqu’à la moitié de ton niveau.',
        ],
      ],
      [
        7,
        ['Sorcery Incarnate', 'Sorcellerie incarnée'],
        [
          'For 2 points, use Innate Sorcery again. While it lasts, two metamagics on each spell.',
          'Contre 2 points, utilise encore Sorcellerie innée. Tant qu’elle dure, deux métamagies par sort.',
        ],
      ],
      [
        20,
        ['Arcane Apotheosis', 'Apothéose arcanique'],
        [
          'During Innate Sorcery, one free metamagic per turn.',
          'Pendant Sorcellerie innée, une métamagie gratuite par tour.',
        ],
      ],
    ],
  },
  warlock: {
    name: ['Warlock', 'Occultiste'],
    about: [
      'Draws powers from a pact with a mysterious being.',
      'Tire ses pouvoirs d’un pacte avec un être mystérieux.',
    ],
    hitDie: 8,
    saves: ['wis', 'cha'],
    skillCount: 2,
    skills: [
      'arcana',
      'deception',
      'history',
      'intimidation',
      'investigation',
      'nature',
      'religion',
    ],
    weapons: SIMPLE,
    armor: LIGHT,
    scores: [8, 14, 13, 12, 10, 15],
    casting: 'warlock',
    wears: { base: 11, dex: 10 },
    kit: {
      items: [
        [1, 'Leather armor', 'Armure de cuir'],
        [1, 'Sickle', 'Serpe'],
        [2, 'Dagger', 'Dague'],
        [1, 'Arcane focus (orb)', 'Focaliseur arcanique (orbe)'],
        [1, 'Book of occult lore', 'Livre de savoir occulte'],
        [1, 'Scholar’s pack', 'Paquetage d’érudit'],
      ],
      attacks: ['sickle', 'dagger'],
      gold: 15,
    },
    gains: [
      [
        1,
        ['Eldritch Invocations', 'Manifestations occultes'],
        [
          'Choose 1 lasting power, such as a pact of the blade, the chain or the tome (3 from level 2, 5 from 5, 6 from 7, 7 from 9, 8 from 12, 9 from 15, 10 from 18).',
          'Choisis 1 pouvoir qui dure, comme un pacte de la lame, de la chaîne ou du grimoire (3 dès le niveau 2, 5 dès le 5, 6 dès le 7, 7 dès le 9, 8 dès le 12, 9 dès le 15, 10 dès le 18).',
        ],
      ],
      [
        1,
        ['Pact Magic', 'Magie de pacte'],
        [
          'You cast warlock spells with Charisma. All your slots have the same level and come back after a short rest. At each level, you may change one spell.',
          'Tu lances les sorts d’occultiste avec le Charisme. Tes emplacements ont tous le même niveau et reviennent après un repos court. À chaque niveau, tu peux changer un sort.',
        ],
      ],
      [
        2,
        ['Magical Cunning', 'Ruse magique'],
        [
          'Once per long rest, a rite of 1 minute gives back half your slots, rounded up.',
          'Une fois par repos long, un rite de 1 minute te rend la moitié de tes emplacements, arrondie au-dessus.',
        ],
      ],
      ...better(4, 8, 12, 16),
      [
        9,
        ['Contact Patron', 'Contact du protecteur'],
        [
          'Contact Other Plane is always prepared; once per long rest, it is free and always succeeds to reach your patron.',
          'Contact avec un autre plan est toujours préparé ; une fois par repos long, il est gratuit et réussit d’office pour joindre ton protecteur.',
        ],
      ],
      [
        11,
        ['Mystic Arcanum', 'Arcanum mystique'],
        [
          'One level 6 warlock spell, free once per long rest. One of level 7 at level 13, of level 8 at 15, of level 9 at 17.',
          'Un sort d’occultiste de niveau 6, gratuit une fois par repos long. Un de niveau 7 au niveau 13, de niveau 8 au 15, de niveau 9 au 17.',
        ],
      ],
      [
        20,
        ['Eldritch Master', 'Maître occulte'],
        [
          'Magical Cunning gives back all your slots.',
          'Ruse magique te rend tous tes emplacements.',
        ],
      ],
    ],
  },
  wizard: {
    name: ['Wizard', 'Magicien'],
    about: [
      'Studies magic in books and knows the most spells.',
      'Étudie la magie dans les livres et connaît le plus de sorts.',
    ],
    hitDie: 6,
    saves: ['int', 'wis'],
    skillCount: 2,
    skills: ['arcana', 'history', 'insight', 'investigation', 'medicine', 'nature', 'religion'],
    weapons: SIMPLE,
    armor: NONE,
    scores: [8, 12, 13, 15, 14, 10],
    casting: 'wizard',
    wears: { base: 10, dex: 10 },
    kit: {
      items: [
        [2, 'Dagger', 'Dague'],
        [1, 'Arcane focus (quarterstaff)', 'Focaliseur arcanique (bâton)'],
        [1, 'Robe', 'Robe'],
        [1, 'Spellbook', 'Grimoire'],
        [1, 'Scholar’s pack', 'Paquetage d’érudit'],
      ],
      attacks: ['quarterstaff', 'dagger'],
      gold: 5,
    },
    gains: [
      [
        1,
        SPELLS,
        [
          'You cast wizard spells with Intelligence. Your spellbook starts with 6 level 1 spells and gains 2 at each level. After a long rest, you may prepare others from it.',
          'Tu lances les sorts de magicien avec l’Intelligence. Ton grimoire a 6 sorts de niveau 1 au départ et en gagne 2 à chaque niveau. Après un repos long, tu peux en préparer d’autres.',
        ],
      ],
      [
        1,
        ['Ritual Adept', 'Adepte des rituels'],
        [
          'Cast the rituals of your spellbook without preparing them.',
          'Lance les rituels de ton grimoire sans les préparer.',
        ],
      ],
      [
        1,
        ['Arcane Recovery', 'Restauration arcanique'],
        [
          'Once per long rest, a short rest gives back slots worth half your level, rounded up, none above level 5.',
          'Une fois par repos long, un repos court te rend des emplacements pour la moitié de ton niveau, arrondie au-dessus, aucun au-delà du niveau 5.',
        ],
      ],
      [
        2,
        ['Scholar', 'Érudit'],
        [
          'Double your proficiency bonus in Arcana, History, Investigation, Medicine, Nature or Religion.',
          'Double ton bonus de maîtrise en Arcanes, Histoire, Investigation, Médecine, Nature ou Religion.',
        ],
      ],
      ...better(4, 8, 12, 16),
      [
        5,
        ['Memorize Spell', 'Mémorisation de sort'],
        [
          'After a short rest, change one prepared spell for another of your spellbook.',
          'Après un repos court, change un sort préparé contre un autre de ton grimoire.',
        ],
      ],
      [
        18,
        ['Spell Mastery', 'Maîtrise des sorts'],
        [
          'Choose a level 1 and a level 2 spell cast with an action: they are free at their lowest level.',
          'Choisis un sort de niveau 1 et un de niveau 2 qui se lancent par une action : ils sont gratuits à leur plus bas niveau.',
        ],
      ],
      [
        20,
        ['Signature Spells', 'Sorts de prédilection'],
        [
          'Choose two level 3 spells: always prepared, each free once per rest.',
          'Choisis deux sorts de niveau 3 : toujours préparés, gratuits une fois chacun par repos.',
        ],
      ],
    ],
  },
} as const satisfies Record<string, ReadyRole>;
