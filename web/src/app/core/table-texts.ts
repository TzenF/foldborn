/** The words of the players' screens and of the invitation, in both languages. */
export const TABLE_EN = {
  // The game master's side
  invite: 'Invite the players',
  devices: 'Phone, tablet or computer: anything with a browser will do.',
  sameWifi: 'Everyone joins the same Wi-Fi as this computer.',
  scan: 'Everyone scans this QR code.',
  qrLabel: 'The QR code to scan',
  noCamera: 'Without a camera',
  typeAddress: 'Type this address in a browser, then the code.',
  codeIs: (code: string) => `Code ${[...code].join(' ')}`,
  noAddress:
    'This computer is on no Wi-Fi that Foldborn knows of. Join one, then run “make up” again.',
  otherAddress: 'Does not open? Another address',
  linked: (count: number) =>
    count === 0 ? 'No screen yet' : count === 1 ? 'One screen follows' : `${count} screens follow`,
  following: 'The players follow',
  allShow: (count: number) =>
    count === 0
      ? 'No screen follows right now. Those that come back will show this:'
      : count === 1
        ? 'One screen is linked. It shows this:'
        : `${count} screens are linked. They all show this:`,
  silent: (count: number) =>
    count === 1 ? 'One screen stopped answering.' : `${count} screens stopped answering.`,
  hide: 'Hide the map for a moment',
  show: 'Show the map again',
  hiddenNow: 'The landscape: the map is hidden',
  inviteMore: 'Invite someone else',
  disconnect: 'Disconnect everyone',
  sleeps: 'A screen turns off by itself?',
  sleepsHelp:
    'It comes back by itself to the right turn when it is woken up. To keep it on, choose a longer delay in the settings of the device: “Display”, then “Screen timeout” or “Auto-Lock”.',
  failed: 'The invitation did not go through. Is Foldborn still running?',
  retry: 'Try again',
  stillSee: (name: string) => `The players still see ${name}.`,
  staysSecret: 'This map stays secret.',
  seeLandscape: 'The players see the landscape.',
  seeThis: 'The players see this map.',
  liveChanges: 'They see each change as you make it.',
  putOnTable: 'Put this one on the table',

  // The players' side
  join: 'Join the table',
  typeCode: 'Type the four digits shown on the game master’s computer.',
  digits: (typed: string) => (typed ? `${[...typed].join(', ')}` : 'No digit yet'),
  erase: 'Erase',
  wrongCode: 'That is not the code. Look at the computer again.',
  waitMinute: 'Too many wrong codes. Wait a minute, then try again.',
  arrives: 'The map will arrive here by itself.',
  arriving: 'The table is on its way',
  over: 'The game is over',
  overHelp: 'See you next time. To come back, scan the new QR code or type the new code.',
  newCode: 'Type a code',
  lost: 'The computer does not answer any more.',
  lostHelp: 'This picture is a moment old. It comes back by itself: do not touch anything.',
  neverFound: 'Check that this device is on the same Wi-Fi as the game master’s computer.',
  wholeMap: 'The whole map',
  backToTurn: 'Back to the turn',
  backToGroup: 'Back to the group',
};

export const TABLE_FR: typeof TABLE_EN = {
  invite: 'Inviter les joueurs',
  devices: 'Téléphone, tablette ou ordinateur : tout ce qui a un navigateur convient.',
  sameWifi: 'Chacun rejoint le même Wi-Fi que cet ordinateur.',
  scan: 'Chacun scanne ce QR code.',
  qrLabel: 'Le QR code à scanner',
  noCamera: 'Sans appareil photo',
  typeAddress: 'Taper cette adresse dans un navigateur, puis le code.',
  codeIs: (code) => `Code ${[...code].join(' ')}`,
  noAddress:
    'Foldborn ne trouve cet ordinateur sur aucun Wi-Fi. Rejoins-en un, puis relance « make up ».',
  otherAddress: 'Ça ne s’ouvre pas ? Autre adresse',
  linked: (count) =>
    count === 0
      ? 'Aucun écran pour l’instant'
      : count === 1
        ? 'Un écran suit'
        : `${count} écrans suivent`,
  following: 'Les joueurs suivent',
  allShow: (count) =>
    count === 0
      ? 'Aucun écran ne suit en ce moment. Ceux qui reviendront montreront ceci :'
      : count === 1
        ? 'Un écran est relié. Il montre ceci :'
        : `${count} écrans sont reliés. Ils montrent tous ceci :`,
  silent: (count) =>
    count === 1 ? 'Un écran ne répond plus.' : `${count} écrans ne répondent plus.`,
  hide: 'Cacher la carte un moment',
  show: 'Remontrer la carte',
  hiddenNow: 'Le paysage : la carte est cachée',
  inviteMore: 'Inviter quelqu’un d’autre',
  disconnect: 'Débrancher tout le monde',
  sleeps: 'Un écran s’éteint tout seul ?',
  sleepsHelp:
    'Il revient seul au bon tour quand on le rallume. Pour qu’il reste allumé, choisis un délai plus long dans les réglages de l’appareil : « Affichage », puis « Mise en veille » ou « Verrouillage automatique ».',
  failed: 'L’invitation n’est pas passée. Foldborn tourne-t-il encore ?',
  retry: 'Réessayer',
  stillSee: (name) => `Les joueurs voient toujours ${name}.`,
  staysSecret: 'Cette carte reste secrète.',
  seeLandscape: 'Les joueurs voient le paysage.',
  seeThis: 'Les joueurs voient cette carte.',
  liveChanges: 'Ils voient chaque changement en direct.',
  putOnTable: 'Mettre celle-ci sur la table',

  join: 'Rejoins la table',
  typeCode: 'Tape les quatre chiffres affichés sur l’ordinateur du MJ.',
  digits: (typed) => (typed ? `${[...typed].join(', ')}` : 'Aucun chiffre pour l’instant'),
  erase: 'Effacer',
  wrongCode: 'Ce n’est pas ce code. Regarde de nouveau l’ordinateur.',
  waitMinute: 'Trop de codes faux. Attends une minute, puis réessaie.',
  arrives: 'La carte arrivera ici toute seule.',
  arriving: 'La table arrive',
  over: 'La partie est finie',
  overHelp: 'À la prochaine ! Pour revenir, scanne le nouveau QR code ou tape le nouveau code.',
  newCode: 'Taper un code',
  lost: 'L’ordinateur ne répond plus.',
  lostHelp: 'Cette image date d’il y a un instant. Ça revient tout seul, ne touche à rien.',
  neverFound: 'Vérifie que cet appareil est sur le même Wi-Fi que l’ordinateur du MJ.',
  wholeMap: 'Toute la carte',
  backToTurn: 'Revenir au tour',
  backToGroup: 'Revenir au groupe',
};
