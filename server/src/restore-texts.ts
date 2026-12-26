import type { CampaignLine, Refusal } from './adapters/restore.ts';

/** What `make restore` says. */
export interface RestoreTexts {
  readonly yes: string;
  readonly copies: string;
  readonly which: string;
  readonly none: string;
  readonly opening: string;
  readonly empty: string;
  readonly lost: string;
  readonly sure: string;
  readonly notSaved: string;
  readonly done: string;
  readonly nothing: string;
  readonly failed: string;
  readonly refused: Record<Refusal, string>;
  date(at: Date): string;
  occasion(name: string): string;
  notInList(count: number): string;
  unreadable(names: readonly string[]): string;
  contains(date: string): string;
  holds(campaign: CampaignLine): string;
  warning(date: string): string;
  saved(name: string): string;
}

const DATE: Intl.DateTimeFormatOptions = { dateStyle: 'long', timeStyle: 'short' };

/** Counts something, in the singular or in the plural; English puts zero in the plural, French does not. */
function count(many: number, one: string, more: string, zero = one): string {
  return `${many} ${many > 1 ? more : many ? one : zero}`;
}

export const EN: RestoreTexts = {
  yes: 'yes',
  copies: 'Your copies:',
  which: 'Number of the copy to look at (Enter to stop): ',
  none: 'There is no copy to bring back in the “backups” folder.',
  opening: 'Opening the copy…',
  empty: 'This copy holds no campaign.',
  lost: 'These campaigns are not in it. They will no longer be there:',
  sure: 'Write “yes” to bring this copy back: ',
  notSaved:
    'What you have now could not be copied. It will be set aside in the database, not erased.\nWrite “yes” to go on: ',
  done: 'Done: your campaigns are as they were that day. Reload Foldborn in your browser.',
  nothing: 'Nothing has changed.',
  failed: 'It did not work. The error is above.',
  refused: {
    damaged: 'This copy is damaged and cannot be opened. Try the one just before.',
    foreign: 'This file is not a copy of Foldborn.',
    newer: 'This copy was made by a newer version of Foldborn. Update Foldborn, then try again.',
  },
  date: (at) => new Intl.DateTimeFormat('en-GB', DATE).format(at),
  occasion: (name) => {
    if (name.startsWith('fight-')) return 'end of a fight';
    if (name.startsWith('day-')) return 'copy of the day';
    if (name.startsWith('before-')) return 'before you brought a copy back';
    return `made by you (${name})`;
  },
  notInList: (many) => `This number is not in the list. Choose between 1 and ${many}.`,
  unreadable: (names) =>
    `These files of the “backups” folder cannot be read, and are not in the list: ${names.join(', ')}`,
  contains: (date) => `The copy of ${date} holds:`,
  holds: ({ isThrown, heroes, chapters, maps }) =>
    [
      count(heroes, 'player', 'players', 'players'),
      count(chapters, 'chapter', 'chapters', 'chapters'),
      count(maps, 'map', 'maps', 'maps'),
      ...(isThrown ? ['in the trash'] : []),
    ].join(', '),
  warning: (date) =>
    `Everything done since ${date} will be replaced, in every campaign.\nClose the pages of Foldborn first. What you have now is copied before: you can come back to it.`,
  saved: (name) => `What you had is copied: backups/${name}`,
};

export const FR: RestoreTexts = {
  yes: 'oui',
  copies: 'Tes copies :',
  which: 'Numéro de la copie à regarder (Entrée pour arrêter) : ',
  none: 'Il n’y a aucune copie à reprendre dans le dossier « backups ».',
  opening: 'Ouverture de la copie…',
  empty: 'Cette copie ne contient aucune campagne.',
  lost: 'Ces campagnes n’y sont pas. Elles ne seront plus là :',
  sure: 'Écris « oui » pour revenir à cette copie : ',
  notSaved:
    'Ce que tu as maintenant n’a pas pu être copié. Ce sera mis de côté dans la base, pas effacé.\nÉcris « oui » pour continuer : ',
  done: 'C’est fait : tes campagnes sont comme ce jour-là. Recharge Foldborn dans ton navigateur.',
  nothing: 'Rien n’a changé.',
  failed: 'Ça n’a pas marché. L’erreur est au-dessus.',
  refused: {
    damaged: 'Cette copie est abîmée et ne s’ouvre pas. Essaie celle d’avant.',
    foreign: 'Ce fichier n’est pas une copie de Foldborn.',
    newer:
      'Cette copie vient d’une version plus récente de Foldborn. Mets Foldborn à jour, puis réessaie.',
  },
  date: (at) => new Intl.DateTimeFormat('fr-FR', DATE).format(at),
  occasion: (name) => {
    if (name.startsWith('fight-')) return 'fin d’un combat';
    if (name.startsWith('day-')) return 'copie du jour';
    if (name.startsWith('before-')) return 'avant un retour à une copie';
    return `faite par toi (${name})`;
  },
  notInList: (many) => `Ce numéro n’est pas dans la liste. Choisis entre 1 et ${many}.`,
  unreadable: (names) =>
    `Ces fichiers du dossier « backups » ne se lisent pas, et ne sont pas dans la liste : ${names.join(', ')}`,
  contains: (date) => `La copie du ${date} contient :`,
  holds: ({ isThrown, heroes, chapters, maps }) =>
    [
      count(heroes, 'joueur', 'joueurs'),
      count(chapters, 'chapitre', 'chapitres'),
      count(maps, 'carte', 'cartes'),
      ...(isThrown ? ['dans la corbeille'] : []),
    ].join(', '),
  warning: (date) =>
    `Tout ce qui a été fait depuis le ${date} sera remplacé, dans toutes les campagnes.\nFerme d’abord les pages de Foldborn. Ce que tu as maintenant est copié avant : tu pourras y revenir.`,
  saved: (name) => `Ce que tu avais est copié : backups/${name}`,
};
