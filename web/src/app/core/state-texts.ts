import type { ConditionKey } from '@rules/conditions';
import { of } from './french';

/** A line of what a state changes: what it is about, then what happens. */
export type Effect = readonly [about: string, change: string];
type Effects = Record<ConditionKey, (name: string) => readonly Effect[]>;

const NO_ACTION_EN: Effect = ['No action', 'nor bonus action, nor reaction, and not a word.'];
const FAILS_EN: Effect = ['Strength and Dexterity saves', 'fail automatically.'];

/** What the states of the rules change (SRD 5.2.1), and the spells kept by concentrating, in English. */
export const STATES_EN = {
  what: (state: string) => `What “${state}” changes`,
  own: 'What does it change?',
  ownHelp: 'You invented this state: write it once, and find it again in this whole campaign.',
  keep: 'Keep',
  rewrite: 'Write it again',
  failed: 'It could not be saved. Try again.',
  held: (state: string) => `${state}: no movement. You can still give some cells back, just below.`,
  effects: {
    blinded: (name) => [
      ['Seeing', 'any check that needs sight fails automatically.'],
      ['Their attacks', 'have disadvantage.'],
      [`Against ${name}:`, 'advantage.'],
    ],
    charmed: (name) => [
      ['The charmer', `cannot be attacked, nor targeted by anything harmful, by ${name}.`],
      ['To talk to them,', 'the charmer has advantage on social checks.'],
    ],
    deafened: () => [['Hearing', 'any check that needs hearing fails automatically.']],
    exhausted: (name) => [
      ['Each level', 'takes 2 off every d20 roll, and 5 ft, or one cell, off their movement.'],
      ['At the sixth,', `${name} dies.`],
      ['A long rest', 'takes one level away.'],
    ],
    frightened: (name) => [
      ['While the source of the fear is in sight,', 'attacks and checks have disadvantage.'],
      ['Moving closer', `to it is something ${name} cannot choose to do.`],
    ],
    grappled: () => [
      ['No movement.', ''],
      ['Their attacks', 'have disadvantage, except against the grappler.'],
      ['The grappler', 'can drag them along: each cell then costs two.'],
    ],
    incapacitated: () => [
      NO_ACTION_EN,
      ['Concentration', 'is lost.'],
      ['Initiative', 'has disadvantage if it is rolled now.'],
    ],
    invisible: (name) => [
      ['Their attacks', 'have advantage.'],
      [`Against ${name}:`, 'disadvantage.'],
      ['Neither holds', 'against someone who can see them anyway.'],
    ],
    paralyzed: (name) => [
      NO_ACTION_EN,
      ['No movement.', ''],
      FAILS_EN,
      [`Against ${name}:`, 'advantage, and a hit from one cell away is a critical hit.'],
    ],
    petrified: (name) => [
      NO_ACTION_EN,
      ['No movement.', ''],
      FAILS_EN,
      [`Against ${name}:`, 'advantage, but all damage is halved.'],
      ['Poison', 'no longer takes hold.'],
    ],
    poisoned: () => [['Their attacks and ability checks', 'have disadvantage.']],
    prone: (name) => [
      ['Standing up', `costs half their movement. Otherwise, ${name} crawls: each cell costs two.`],
      ['Their attacks', 'have disadvantage.'],
      [`Against ${name}:`, 'advantage from one cell away, disadvantage from further.'],
    ],
    restrained: (name) => [
      ['No movement.', ''],
      ['Their attacks', 'have disadvantage.'],
      [`Against ${name}:`, 'advantage.'],
      ['Dexterity saves', 'have disadvantage.'],
    ],
    stunned: (name) => [
      NO_ACTION_EN,
      FAILS_EN,
      [`Against ${name}:`, 'advantage.'],
      ['Moving', 'is still possible: the rules of 2024 do not forbid it.'],
    ],
    unconscious: (name) => [
      [`${name} falls prone,`, 'drops everything, and can neither act, nor move, nor speak.'],
      FAILS_EN,
      [
        `Against ${name}:`,
        'advantage from one cell away, where any hit is a critical hit. A normal roll from further.',
      ],
    ],
  } satisfies Effects as Effects,

  spell: 'Their concentration',
  castSpell: 'Note a spell',
  spellName: 'The spell that goes on',
  endSpell: 'It ends',
  lost: (name: string, spell: string) => `${name} loses their concentration: “${spell}” ends.`,
  keeps: (name: string) => `Does ${name} keep their spell?`,
  onSpell: (name: string) => `${name} is concentrating on`,
  blow: (points: number) =>
    `and just took ${points} ${points === 1 ? 'point' : 'points'} of damage.`,
  mustReach: 'Their Constitution saving throw must reach at least',
  withBonus: (bonus: string) => `with their bonus of ${bonus}`,
  noBonus: 'their bonus is not on their sheet',
  passed: 'Made it, the spell goes on',
  missed: 'Missed, the spell ends',
  more: (count: number) =>
    count === 1 ? 'One more roll after this one.' : `${count} more rolls after this one.`,
};

const NO_ACTION_FR: Effect = ['Aucune action,', 'ni action bonus, ni réaction, et pas un mot.'];
const FAILS_FR: Effect = ['Jets de sauvegarde de Force et de Dextérité :', 'ratés d’office.'];

/** The same in French. */
export const STATES_FR: typeof STATES_EN = {
  what: (state) => `Ce que « ${state} » change`,
  own: 'Qu’est-ce que ça change ?',
  ownHelp: 'Tu as inventé cet état : écris-le une fois, et tu le retrouves dans toute la campagne.',
  keep: 'Garder',
  rewrite: 'Réécrire',
  failed: 'Ça n’a pas pu être enregistré. Réessaie.',
  held: (state) =>
    `${state} : aucun déplacement. Tu peux quand même lui redonner des cases, juste en dessous.`,
  effects: {
    blinded: (name) => [
      ['Voir :', 'tout jet qui demande de voir est raté d’office.'],
      ['Ses attaques', 'ont un désavantage.'],
      [`Contre ${name} :`, 'avantage.'],
    ],
    charmed: (name) => [
      [
        'Qui a lancé le charme',
        `ne peut pas être la cible d’une attaque ou d’un sort ${of(name)} qui blesse.`,
      ],
      ['Pour lui parler,', 'cette créature a un avantage à ses jets.'],
    ],
    deafened: () => [['Entendre :', 'tout jet qui demande d’entendre est raté d’office.']],
    exhausted: (name) => [
      [
        'Chaque niveau',
        'retire 2 à tous ses jets de d20, et 1,5 m, soit une case, à son déplacement.',
      ],
      ['Au sixième,', `${name} meurt.`],
      ['Un repos long', 'enlève un niveau.'],
    ],
    frightened: (name) => [
      [
        'Tant que la cause de sa peur est en vue,',
        'ses attaques et ses jets de caractéristique ont un désavantage.',
      ],
      ['S’en approcher :', `${name} ne peut pas le choisir.`],
    ],
    grappled: () => [
      ['Aucun déplacement.', ''],
      ['Ses attaques', 'ont un désavantage, sauf contre qui l’agrippe.'],
      ['Qui l’agrippe', 'peut l’emmener avec soi : chaque case en coûte alors deux.'],
    ],
    incapacitated: () => [
      NO_ACTION_FR,
      ['Sa concentration', 'est perdue.'],
      ['Son initiative', 'a un désavantage si elle se lance maintenant.'],
    ],
    invisible: (name) => [
      ['Ses attaques', 'ont un avantage.'],
      [`Contre ${name} :`, 'désavantage.'],
      ['Ni l’un ni l’autre', 'face à quelqu’un qui arrive à le voir quand même.'],
    ],
    paralyzed: (name) => [
      NO_ACTION_FR,
      ['Aucun déplacement.', ''],
      FAILS_FR,
      [`Contre ${name} :`, 'avantage, et un coup porté à une case est un coup critique.'],
    ],
    petrified: (name) => [
      NO_ACTION_FR,
      ['Aucun déplacement.', ''],
      FAILS_FR,
      [`Contre ${name} :`, 'avantage, mais tous les dégâts sont divisés par deux.'],
      ['Le poison', 'n’a plus de prise.'],
    ],
    poisoned: () => [['Ses attaques et ses jets de caractéristique', 'ont un désavantage.']],
    prone: (name) => [
      [
        'Se relever',
        `coûte la moitié de son déplacement. Sinon, ${name} rampe : chaque case en coûte deux.`,
      ],
      ['Ses attaques', 'ont un désavantage.'],
      [`Contre ${name} :`, 'avantage à une case, désavantage de plus loin.'],
    ],
    restrained: (name) => [
      ['Aucun déplacement.', ''],
      ['Ses attaques', 'ont un désavantage.'],
      [`Contre ${name} :`, 'avantage.'],
      ['Ses jets de sauvegarde de Dextérité', 'ont un désavantage.'],
    ],
    stunned: (name) => [
      NO_ACTION_FR,
      FAILS_FR,
      [`Contre ${name} :`, 'avantage.'],
      ['Se déplacer', 'reste possible : les règles de 2024 ne l’interdisent pas.'],
    ],
    unconscious: (name) => [
      [`${name} tombe à terre,`, 'lâche tout, et ne peut ni agir, ni bouger, ni parler.'],
      FAILS_FR,
      [
        `Contre ${name} :`,
        'avantage à une case, où tout coup qui touche est critique. Un jet normal de plus loin.',
      ],
    ],
  },

  spell: 'Sa concentration',
  castSpell: 'Noter un sort',
  spellName: 'Le sort qui continue',
  endSpell: 'Il s’arrête',
  lost: (name, spell) => `${name} perd sa concentration : « ${spell} » s’arrête.`,
  keeps: (name) => `${name} garde son sort ?`,
  onSpell: (name) => `${name} se concentre sur`,
  blow: (points) => `et vient de prendre ${points} point${points > 1 ? 's' : ''} de dégâts.`,
  mustReach: 'Son jet de sauvegarde de Constitution doit faire au moins',
  withBonus: (bonus) => `avec son bonus de ${bonus}`,
  noBonus: 'son bonus n’est pas sur sa fiche',
  passed: 'Réussi, le sort continue',
  missed: 'Raté, le sort s’arrête',
  more: (count) =>
    count === 1 ? 'Encore un jet après celui-ci.' : `Encore ${count} jets après celui-ci.`,
};
