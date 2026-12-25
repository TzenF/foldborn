import type { NameList } from '@rules/names';

/** Naming someone who was not planned, in English. */
export const NAMES_EN = {
  open: 'Someone unexpected',
  title: 'Someone unexpected',
  offered: 'Names',
  others: 'Six other names',
  choose: 'Choose my lists of names',
  about: 'Who is it? One sentence, if you like',
  joinsChapter: 'They join the characters of the chapter. This name will not be offered again.',
  joinsCampaign: 'They join the characters of the campaign. This name will not be offered again.',
  add: (name: string) => (name ? `Add ${name}` : 'Choose a name'),
  added: (name: string) => `${name} is now among the characters of the campaign.`,
  none: 'Every name of these lists is taken. Choose another list, or add your own names.',
  listsTitle: 'Where the names come from',
  listsHelp: 'Your choice stays for the whole campaign.',
  own: 'Your own names, one per line',
  keep: 'Use these names',
  back: 'Back to the names',
  failed: 'It could not be saved. Try again.',
  lists: {
    castle: 'Castles of England',
    north: 'The North',
    mist: 'Celtic mists',
    harbour: 'Southern harbours',
    temple: 'Ancient Greece and Rome',
    steppe: 'Eastern Europe',
    sands: 'Persia and Arabia',
    empire: 'Japan',
    today: 'Nowadays',
    stars: 'The future',
  } satisfies Record<NameList, string>,
};

/** The same in French. */
export const NAMES_FR: typeof NAMES_EN = {
  open: 'Quelqu’un d’imprévu',
  title: 'Quelqu’un d’imprévu',
  offered: 'Des noms',
  others: 'Six autres noms',
  choose: 'Choisir mes listes de noms',
  about: 'Qui est-ce ? Une phrase, si tu veux',
  joinsChapter:
    'Cette personne rejoint les personnages du chapitre. Son nom ne te sera plus proposé.',
  joinsCampaign:
    'Cette personne rejoint les personnages de la campagne. Son nom ne te sera plus proposé.',
  add: (name) => (name ? `Ajouter ${name}` : 'Choisis un nom'),
  added: (name) => `${name} est maintenant dans les personnages de la campagne.`,
  none: 'Tous les noms de ces listes sont pris. Choisis une autre liste, ou ajoute les tiens.',
  listsTitle: 'D’où viennent les noms',
  listsHelp: 'Ton choix reste pour toute la campagne.',
  own: 'Tes propres noms, un par ligne',
  keep: 'Prendre ces noms',
  back: 'Revenir aux noms',
  failed: 'Ça n’a pas pu être enregistré. Réessaie.',
  lists: {
    castle: 'Châteaux d’Angleterre',
    north: 'Pays du Nord',
    mist: 'Brumes celtes',
    harbour: 'Ports du Sud',
    temple: 'Grèce et Rome antiques',
    steppe: 'Pays de l’Est',
    sands: 'Perse et Arabie',
    empire: 'Japon',
    today: 'De nos jours',
    stars: 'Le futur',
  },
};
