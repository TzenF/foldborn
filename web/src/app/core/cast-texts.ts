/** Who the characters are, and what is noted about them, in English. */
export const CAST_EN = {
  title: 'The characters',
  add: 'Add a character',
  noAdd: 'Add nobody',
  who: 'Who is in this chapter?',
  create: 'Create a character',
  whoIs: 'Who is this?',
  close: 'Close',
  backToText: 'Back to the text of the chapter',
  take: 'Take out of this chapter',
  toNote: (name: string) => `To note about ${name}`,
  note: 'Note it',
  notes: 'Your notes',
  failed: 'The note was not kept. It is still here: try again.',
  blank: 'Nothing is written yet. What you write on the sheet can be read here.',
  toPlay: 'To play this character',
  traits: {
    personality: 'What they are like',
    voice: 'How they talk',
    wants: 'What they want',
    hides: 'What they hide',
  },
};

/** The same in French. */
export const CAST_FR: typeof CAST_EN = {
  title: 'Les personnages',
  add: 'Ajouter un personnage',
  noAdd: 'N’ajouter personne',
  who: 'Qui est dans ce chapitre ?',
  create: 'Créer un personnage',
  whoIs: 'Qui est-ce ?',
  close: 'Fermer',
  backToText: 'Revenir au texte du chapitre',
  take: 'Retirer de ce chapitre',
  toNote: (name) => `À noter sur ${name}`,
  note: 'Noter',
  notes: 'Tes notes',
  failed: 'La note n’a pas été gardée. Elle est encore là : réessaie.',
  blank: 'Rien n’est encore écrit. Ce que tu écris sur sa fiche se lit ici.',
  toPlay: 'Pour jouer ce personnage',
  traits: {
    personality: 'Son caractère',
    voice: 'Sa façon de parler',
    wants: 'Ce que ce personnage veut',
    hides: 'Ce que ce personnage cache',
  },
};
