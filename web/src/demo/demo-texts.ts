/** The words that only the online demo says, in both languages. */
const EN = {
  code: 'See the code on GitHub',
  pitch:
    'Foldborn helps a game master prepare their role-playing games, and show the fight to their players.',
  fight: 'Join the fight',
  visit: 'Visit the campaign',
  promise: 'This is a demo: try everything, nothing leaves your browser.',
  three: 'Three things to try',
  campaign: 'The dark lighthouse',
  story: 'A fishing village, three missing boats',
  allCampaigns: 'All the campaigns',
  draw: 'Draw a map',
  drawHelp: 'Start from a ready-made place, a cave or a castle, and change anything you like.',
  drawNow: 'Draw',
  create: 'Create a character',
  createHelp: 'Choose a species, a class and spells from the lists: the sheet fills itself in.',
  createNow: 'Create',
  watch: 'See the players’ screen',
  watchHelp: 'The same fight, without the traps or the hidden enemies.',
  watchNow: 'Look',
  about:
    'Foldborn is a personal project, made for a real table. Installed on a computer, it also shows the fight on the players’ phones and keeps copies of the campaigns.',
  source: 'Rules, enemies and spells: SRD 5.2.1, CC BY 4.0 licence',

  demo: 'Demo.',
  stays: 'Try everything: your changes stay in this browser.',
  forgets: 'Your browser refuses to keep anything: your changes will be lost when you leave.',
  reset: 'Start over',
  resetTitle: 'Start the demo over?',
  resetHelp:
    'Everything you changed or created here will be erased. The campaign goes back to how it was at the beginning.',
  resetNow: 'Erase my changes',
  resetFailed: 'It did not work. Close the other windows of the demo, then try again.',
  keep: 'Keep my changes',

  tips: 'Play your first turn',
  move: 'Move Brann',
  moveHelp: 'Drag him, or click him and then a lit square.',
  attack: 'Attack the ogre',
  attackHelp:
    'Click on it, then take away 9 hit points. At a real table, the dice decide how many.',
  attackNow: 'Write 9 under “How many points?”, then click “Hurt”.',
  pass: 'Go to the next turn',
  passHelp: 'The gold button, at the bottom.',
  done: 'Done',
  played: 'You played your first turn',
  playedHelp:
    'Go on with the fight, or open the players’ window: it follows everything you do, without your secrets.',
  hideTips: 'Hide these tips',

  noPhones: 'Installed at home, Foldborn also shows the fight on the players’ phones.',
  noCopies: 'Installed at home, Foldborn makes a safety copy of all the campaigns here.',
};

const FR: typeof EN = {
  code: 'Voir le code sur GitHub',
  pitch:
    'Foldborn aide un maître du jeu à préparer ses parties de jeu de rôle, et à montrer le combat à ses joueurs.',
  fight: 'Entrer dans le combat',
  visit: 'Visiter la campagne',
  promise: 'C’est une démo : essaie tout, rien ne quitte ton navigateur.',
  three: 'Trois choses à essayer',
  campaign: 'Le phare éteint',
  story: 'Un village de pêcheurs, trois bateaux disparus',
  allCampaigns: 'Toutes les campagnes',
  draw: 'Dessine une carte',
  drawHelp: 'Pars d’un lieu tout prêt, une grotte ou un château, et change tout ce que tu veux.',
  drawNow: 'Dessiner',
  create: 'Crée un personnage',
  createHelp: 'Choisis son espèce, sa classe et ses sorts dans les listes : sa fiche se remplit.',
  createNow: 'Créer',
  watch: 'Regarde l’écran des joueurs',
  watchHelp: 'Le même combat, sans les pièges ni les ennemis cachés.',
  watchNow: 'Regarder',
  about:
    'Foldborn est un projet personnel, fait pour une vraie table. Installé sur un ordinateur, il montre aussi le combat sur les téléphones des joueurs et garde des copies des campagnes.',
  source: 'Règles, ennemis et sorts : SRD 5.2.1, licence CC BY 4.0',

  demo: 'Démo.',
  stays: 'Essaie tout : tes changements restent dans ce navigateur.',
  forgets:
    'Ton navigateur refuse de garder quoi que ce soit : tes changements seront perdus en partant.',
  reset: 'Remettre à zéro',
  resetTitle: 'Remettre la démo à zéro ?',
  resetHelp:
    'Tout ce que tu as changé ou créé ici sera effacé. La campagne redevient comme au début.',
  resetNow: 'Effacer mes changements',
  resetFailed: 'Ça n’a pas marché. Ferme les autres fenêtres de la démo, puis réessaie.',
  keep: 'Garder mes changements',

  tips: 'Joue ton premier tour',
  move: 'Déplace Brann',
  moveHelp: 'Fais-le glisser, ou clique sur lui puis sur une case éclairée.',
  attack: 'Attaque l’ogre',
  attackHelp:
    'Clique sur lui, puis retire-lui 9 points de vie. À une vraie table, ce sont les dés qui le disent.',
  attackNow: 'Écris 9 sous « Combien de points ? », puis clique sur « Blesser ».',
  pass: 'Passe au tour suivant',
  passHelp: 'C’est le bouton doré, tout en bas.',
  done: 'Fait',
  played: 'Tu as joué ton premier tour',
  playedHelp:
    'Continue le combat, ou ouvre la vue des joueurs : elle suit tout ce que tu fais, sans tes secrets.',
  hideTips: 'Cacher ces conseils',

  noPhones: 'Installé chez toi, Foldborn montre aussi le combat sur les téléphones des joueurs.',
  noCopies: 'Installé chez toi, Foldborn fait ici une copie de sécurité de toutes les campagnes.',
};

export const DEMO_TEXTS = { en: EN, fr: FR };
