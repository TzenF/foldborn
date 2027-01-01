/** The words that lead from one page to another, and those of the pages of a campaign, in both languages. */
export const PAGES_EN = {
  campaigns: 'Campaigns',
  session: 'Session',
  story: 'Story',
  people: 'Characters',
  maps: 'Maps',
  loot: 'Loot',
  search: 'Search',
  settings: 'Settings',
  resume: (campaign: string) => `Go on with “${campaign}”`,
  yours: (count: number) => (count === 1 ? 'Your campaign' : `Your ${count} campaigns`),

  openChapter: 'Open the chapter',
  lastTime: 'Last time:',
  group: 'The group',
  chapterMaps: 'The maps of this chapter',
  someMaps: 'The maps',
  allMaps: (count: number) => (count === 1 ? 'See the map' : `See the ${count} maps`),
  start: 'Where do you start?',
  startHelp:
    'The three can be done in any order, and changed at any time. A map is enough to play a first fight.',
  noHero: 'Nobody sets out yet.',

  players: 'The players',
  foes: 'The planned enemies',
  noFoe: 'Prepare here those your players will meet. They wait until you place them on a map.',
  others: 'The others',
  othersHelp: 'Those you play yourself: a merchant, an ally, a witness.',

  forNext: 'For the next session:',
  moreMaps: 'The other maps',
  unlinked: 'In no chapter yet',

  readUniverse: 'Read the universe',
  editUniverse: 'Change it',
  language: 'Language',

  /** The tabs of the browser. The players may read them: they say what a page is, never what is in it. */
  tabs: {
    chapter: 'Chapter',
    lastTime: 'Last time',
    foe: 'Enemy',
    other: 'Character',
    map: 'Map',
    fight: 'Fight',
    exploring: 'Exploration',
    trash: 'Trash',
    table: 'Players’ view',
  },
};
export const PAGES_FR: typeof PAGES_EN = {
  campaigns: 'Campagnes',
  session: 'Séance',
  story: 'Histoire',
  people: 'Personnages',
  maps: 'Cartes',
  loot: 'Butin',
  search: 'Chercher',
  settings: 'Réglages',
  resume: (campaign) => `Reprendre « ${campaign} »`,
  yours: (count) => (count === 1 ? 'Ta campagne' : `Tes ${count} campagnes`),

  openChapter: 'Ouvrir le chapitre',
  lastTime: 'La dernière fois :',
  group: 'Le groupe',
  chapterMaps: 'Les cartes de ce chapitre',
  someMaps: 'Les cartes',
  allMaps: (count) => (count === 1 ? 'Voir la carte' : `Voir les ${count} cartes`),
  start: 'Par quoi commencer ?',
  startHelp:
    'Les trois se font dans l’ordre que tu veux et se changent à tout moment. Une carte suffit pour jouer un premier combat.',
  noHero: 'Personne ne part encore.',

  players: 'Les joueurs',
  foes: 'Les ennemis prévus',
  noFoe:
    'Prépare ici ceux que tes joueurs vont rencontrer. Ils attendent que tu les poses sur une carte.',
  others: 'Les autres',
  othersHelp: 'Ceux que tu joues toi-même : un marchand, un allié, un témoin.',

  forNext: 'Pour la prochaine séance :',
  moreMaps: 'Les autres cartes',
  unlinked: 'Pas encore dans un chapitre',

  readUniverse: 'Lire l’univers',
  editUniverse: 'Le modifier',
  language: 'Langue',

  tabs: {
    chapter: 'Chapitre',
    lastTime: 'La dernière fois',
    foe: 'Ennemi',
    other: 'Personnage',
    map: 'Carte',
    fight: 'Combat',
    exploring: 'Exploration',
    trash: 'Corbeille',
    table: 'Vue des joueurs',
  },
};
