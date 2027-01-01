import type { ReadyMonster } from '../../rules/src/monsters.ts';

/**
 * The monsters the enemies of the demo start from, as in `monster-list.ts` but without their official text: that list is
 * too heavy to load before the first page. A test compares both.
 */
export const LIGHTHOUSE_FOES = {
  ogre: {
    name: ['Ogre', 'Ogre'],
    figure: 'giant',
    kind: 'giant',
    size: 'large',
    power: 2,
    scores: [19, 8, 16, 5, 7, 7],
    armor: 11,
    hp: 68,
    hitDice: '8d10 + 24',
    speed: ['40 ft.', '12 m'],
    attacks: [
      [
        ['Greatclub', 'Massue'],
        '+6',
        ['2d8 + 4 bludgeoning', '2d8 + 4 contondants'],
        ['5 ft.', '1,50 m'],
        ['', ''],
      ],
      [
        ['Javelin', 'Javeline'],
        '+6',
        ['2d6 + 4 piercing', '2d6 + 4 perforants'],
        ['5 ft., or 30 to 120 ft.', '1,50 m, ou 9 à 36 m'],
        ['', ''],
      ],
    ],
    features: [
      'Senses. Darkvision 60 ft.; Passive Perception 8. Languages: Common, Giant.',
      'Sens. Vision dans le noir 18 m, Perception passive 8. Parle commun et géant.',
    ],
  },
  bandit: {
    name: ['Bandit', 'Bandit'],
    figure: 'rogue',
    kind: 'humanoid',
    size: 'medium',
    orSmall: true,
    power: 0.125,
    scores: [11, 12, 12, 10, 10, 10],
    armor: 12,
    hp: 11,
    hitDice: '2d8 + 2',
    speed: ['30 ft.', '9 m'],
    attacks: [
      [
        ['Scimitar', 'Cimeterre'],
        '+3',
        ['1d6 + 1 slashing', '1d6 + 1 tranchants'],
        ['5 ft.', '1,50 m'],
        ['', ''],
      ],
      [
        ['Light Crossbow', 'Arbalète légère'],
        '+3',
        ['1d8 + 1 piercing', '1d8 + 1 perforants'],
        ['80 to 320 ft.', '24 à 96 m'],
        ['', ''],
      ],
    ],
    features: [
      'Senses. Passive Perception 10. Languages: Common, Thieves’ Cant.',
      'Sens. Perception passive 10. Parle commun et argot des voleurs.',
    ],
  },
  guard: {
    name: ['Guard', 'Garde'],
    figure: 'knight',
    kind: 'humanoid',
    size: 'medium',
    orSmall: true,
    power: 0.125,
    scores: [13, 12, 12, 10, 11, 10],
    armor: 16,
    hp: 11,
    hitDice: '2d8 + 2',
    speed: ['30 ft.', '9 m'],
    corrected: { 'skill.perception': 2 },
    attacks: [
      [
        ['Spear', 'Lance'],
        '+3',
        ['1d6 + 1 piercing', '1d6 + 1 perforants'],
        ['5 ft., or 20 to 60 ft.', '1,50 m, ou 6 à 18 m'],
        ['', ''],
      ],
    ],
    features: [
      'Senses. Passive Perception 12. Skills: Perception +2. Languages: Common.',
      'Sens. Perception passive 12. Perception +2. Parle commun.',
    ],
  },
} as const satisfies Record<string, Omit<ReadyMonster, 'text'>>;
