import type { Element } from '@rules/elements';
import { of } from './french';

/** What the game master hides from the players, in English. */
export const EXPLORE_EN = {
  hide: 'Hide what they have not explored',
  hideHelp: 'Their pawns uncover the map as they move.',
  far: 'How far they see',
  noLimit: 'No limit',
  torch: 'Torch',
  other: 'Other',
  farCells: 'Cells they see',
  reach: (length: string, cells: number) =>
    `${length}, or ${cells} ${cells === 1 ? 'cell' : 'cells'}`,
  byHand: 'By hand, if you like',
  uncover: 'Uncover',
  cover: 'Hide again',
  coverAll: 'Hide everything again',
  confirmAll: 'This map is on the table: the players will see all of it. Show it whole?',
  title: 'Uncover or hide again',
  darkHelp: 'The players see nothing of what is darkened.',
  drag: 'Draw a rectangle on the map.',
  dragHelp: 'A click is one cell.',
  hintUncover: 'Draw a rectangle over what you want to uncover. A click is one cell.',
  hintCover: 'Draw a rectangle over what you want to hide again. A click is one cell.',
  keys: 'Hold Shift with the arrow keys to draw a rectangle, then press Enter.',
  hintDoor: 'What the group sees through the open door will appear on the screens of the players.',
  dark: 'not explored',
  backTo: (name: string) => `Back to ${name}’s turn`,
  open: 'Open',
  shut: 'Close',
  /** A door once chosen, when its name alone does not say that it is shut. */
  shutDoor: 'Closed door',
  through: 'One can walk and see through it',
  /** What stops the sight too. */
  stops: {
    wallMark: 'It stops steps and sight',
    door: 'It stops steps and sight',
    doorMark: 'It stops steps and sight',
    airlock: 'It stops steps and sight',
    gate: 'It stops steps, not sight',
  } satisfies Partial<Record<Element, string>>,
};

/** What the game master hides from the players, in French. */
export const EXPLORE_FR: typeof EXPLORE_EN = {
  hide: 'Cacher ce qu’ils n’ont pas exploré',
  hideHelp: 'Leurs pions découvrent la carte en avançant.',
  far: 'Jusqu’où ils voient',
  noLimit: 'Sans limite',
  torch: 'Torche',
  other: 'Autre',
  farCells: 'Cases qu’ils voient',
  reach: (length, cells) => `${length}, soit ${cells} ${cells === 1 ? 'case' : 'cases'}`,
  byHand: 'À la main, si tu veux',
  uncover: 'Dévoiler',
  cover: 'Recacher',
  coverAll: 'Tout recacher',
  confirmAll:
    'Cette carte est sur la table : les joueurs la verront en entier. La montrer toute entière ?',
  title: 'Dévoiler ou recacher',
  darkHelp: 'Les joueurs ne voient rien de ce qui est assombri.',
  drag: 'Tire un rectangle sur la carte.',
  dragHelp: 'Un clic vaut une case.',
  hintUncover: 'Tire un rectangle sur ce que tu veux dévoiler. Un clic vaut une case.',
  hintCover: 'Tire un rectangle sur ce que tu veux recacher. Un clic vaut une case.',
  keys: 'Garde Maj enfoncée avec les flèches pour tirer un rectangle, puis appuie sur Entrée.',
  hintDoor: 'Ce que le groupe voit par la porte ouverte apparaîtra sur les écrans des joueurs.',
  dark: 'pas explorée',
  backTo: (name) => `Revenir au tour ${of(name)}`,
  open: 'Ouvrir',
  shut: 'Fermer',
  shutDoor: 'Porte fermée',
  through: 'On y passe et on voit à travers',
  stops: {
    wallMark: 'Il arrête les pas et la vue',
    door: 'Elle arrête les pas et la vue',
    doorMark: 'Elle arrête les pas et la vue',
    airlock: 'Il arrête les pas et la vue',
    gate: 'Elle arrête les pas, pas la vue',
  },
};

/** Playing on a picture of one's own, in English. */
export const PICTURE_EN = {
  own: 'My own picture',
  title: 'Line up the grid',
  another: 'Choose another picture',
  drag: 'Drag the corners of the gold frame to the edges of the map.',
  dragHelp: 'The blue lines must fall on those of the picture.',
  corners: ['Top left corner', 'Top right corner', 'Bottom left corner', 'Bottom right corner'],
  cornerHelp: 'Arrow keys to move it',
  columns: 'Cells across',
  size: (width: number, height: number) =>
    `That is ${width} by ${height} cells: ${width * 5} ft by ${height * 5} ft.`,
  tooLong: 'This part is too long for square cells. Drag the corners closer to a square.',
  create: 'Create the map',
  preparing: 'Preparing the picture…',
  stays: 'The picture stays on your computer and on the screens of your table.',
  mark: 'Mark the picture',
  place: 'Place on the picture',
  hintMark: 'Click or drag along the walls. The players never see these marks.',
  hintErase: 'The eraser gives the picture back as it was.',
  isPdf: 'A PDF cannot be a map. Take a screenshot of its page, then choose that picture.',
};

/** Playing on a picture of one's own, in French. */
export const PICTURE_FR: typeof PICTURE_EN = {
  own: 'Ma propre image',
  title: 'Cale le quadrillage',
  another: 'Choisir une autre image',
  drag: 'Tire les coins du cadre doré jusqu’aux bords de la carte.',
  dragHelp: 'Les traits bleus doivent tomber sur ceux de l’image.',
  corners: [
    'Coin en haut à gauche',
    'Coin en haut à droite',
    'Coin en bas à gauche',
    'Coin en bas à droite',
  ],
  cornerHelp: 'Flèches pour le déplacer',
  columns: 'Cases en largeur',
  size: (width, height) =>
    `Soit ${width} cases sur ${height} : ${meters(width)} sur ${meters(height)}.`,
  tooLong: 'Cette partie est trop longue pour des cases carrées. Rapproche les coins d’un carré.',
  create: 'Créer la carte',
  preparing: 'Je prépare l’image…',
  stays: 'L’image reste sur ton ordinateur et sur les écrans de ta table.',
  mark: 'Marquer l’image',
  place: 'Poser sur l’image',
  hintMark: 'Clique ou fais glisser le long des murs. Les joueurs ne voient jamais ces marques.',
  hintErase: 'La gomme rend l’image comme elle était.',
  isPdf:
    'Un PDF ne peut pas servir de carte. Fais une capture d’écran de sa page, puis choisis cette image.',
};

/** Writes a number of cells in meters: « 36 m », « 22,50 m ». */
function meters(cells: number): string {
  const length = cells * 1.5;
  const digits = Number.isInteger(length) ? 0 : 2;
  return `${length.toLocaleString('fr', { minimumFractionDigits: digits })} m`;
}
