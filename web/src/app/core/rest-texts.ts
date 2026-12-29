import type { Rest } from '@rules/rest';
import { CHOICES_EN, CHOICES_FR } from './choice-texts';
import { people } from './numbers';

/** How much there was before; null when nothing changes. */
type Before = number | null;

/** The rests of the group, in English. */
export const REST_EN = {
  names: { short: 'Short rest', long: 'Long rest' } satisfies Record<Rest, string>,
  about: {
    short: 'An hour to catch your breath. Everyone may roll hit dice to heal.',
    long: 'A night of eight hours, six of them asleep.',
  } satisfies Record<Rest, string>,
  who: { short: 'Who rests', long: 'Who sleeps' } satisfies Record<Rest, string>,
  dice: 'Hit dice rolled',
  total: 'Total of the dice',
  hp: 'Hit points',
  hitDice: 'Hit dice',
  slots: 'Spell slots',
  reread: 'To read again on the sheet',
  outOf: (max: number | null, before: Before) =>
    [max === null ? '' : `out of ${max}`, before === null ? '' : `instead of ${before}`]
      .filter(Boolean)
      .join(', '),
  unknown: 'not on the sheet',
  noSpells: 'no spells',
  nothing: 'nothing',
  slotsBack: (count: number) => `${count} spell ${count === 1 ? 'slot' : 'slots'} back`,
  atZero: 'Nobody can start a rest at 0 hit points. Give them back at least 1 hit point first.',
  awake: 'Does not rest: nothing changes on the sheet.',
  missing: (names: string) => `Total of the dice still to write: ${names}.`,
  go: { short: 'Take the short rest', long: 'Take the long rest' } satisfies Record<Rest, string>,
  help: {
    short:
      'The players roll their dice, you write the total. Constitution adds itself, once per die. Nothing is written before this click, and you can undo it.',
    long: 'Temporary hit points and death saves are erased too. An exhausted character loses one level of exhaustion: the sheet does not count it, tell their player.',
  } satisfies Record<Rest, string>,
  done: (rest: Rest, names: readonly string[], isAll: boolean) => {
    const all = isAll && names.length > 1;
    return `${REST_EN.names[rest]} done for ${all ? `all ${people('en', names.length)}` : CHOICES_EN.and(names)}.`;
  },
  undo: 'Undo',
  outdated:
    'A sheet was changed in the meantime: nothing was written. Look at the numbers again, then press once more.',
  failed: 'Nothing was written: Foldborn does not answer. Try again.',
  notUndone: 'A sheet was changed since: nothing was undone.',
  fighting: 'A fight is under way: finish it before the rest.',
  toFight: 'Go back to the fight',
};

/** The same in French. */
export const REST_FR: typeof REST_EN = {
  names: { short: 'Repos court', long: 'Repos long' },
  about: {
    short: 'Une heure de pause. Chacun peut lancer des dés de vie pour se soigner.',
    long: 'Une nuit de huit heures, dont six de sommeil.',
  },
  who: { short: 'Qui se repose', long: 'Qui dort' },
  dice: 'Dés de vie lancés',
  total: 'Total des dés',
  hp: 'Points de vie',
  hitDice: 'Dés de vie',
  slots: 'Emplacements de sorts',
  reread: 'À relire sur sa fiche',
  outOf: (max, before) =>
    [max === null ? '' : `sur ${max}`, before === null ? '' : `au lieu de ${before}`]
      .filter(Boolean)
      .join(', '),
  unknown: 'pas écrits sur la fiche',
  noSpells: 'pas de sorts',
  nothing: 'rien',
  slotsBack: (count) =>
    count === 1 ? '1 emplacement de sort revient' : `${count} emplacements de sorts reviennent`,
  atZero:
    'À 0 point de vie, on ne peut pas commencer un repos. Rends-lui d’abord au moins 1 point de vie.',
  awake: 'Ne se repose pas : rien ne change sur sa fiche.',
  missing: (names) => `Total des dés à écrire : ${names}.`,
  go: { short: 'Faire le repos court', long: 'Faire le repos long' },
  help: {
    short:
      'Les joueurs lancent leurs dés, tu écris le total. La Constitution s’ajoute toute seule, une fois par dé. Rien ne s’écrit avant ce clic, et tu pourras annuler.',
    long: 'Les points de vie temporaires et les jets contre la mort s’effacent aussi. Un personnage épuisé perd un niveau d’épuisement : la fiche ne le compte pas, dis-le à son joueur.',
  },
  done: (rest, names, isAll) => {
    const all = isAll && names.length > 1;
    return `${REST_FR.names[rest]} fait pour ${all ? `les ${people('fr', names.length)}` : CHOICES_FR.and(names)}.`;
  },
  undo: 'Annuler',
  outdated:
    'Une fiche a changé entre-temps : rien n’a été écrit. Regarde à nouveau les chiffres, puis recommence.',
  failed: 'Rien n’a été écrit : Foldborn ne répond pas. Réessaie.',
  notUndone: 'Une fiche a changé depuis : rien n’a été annulé.',
  fighting: 'Un combat est en cours : termine-le avant le repos.',
  toFight: 'Reprendre le combat',
};
