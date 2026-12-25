import { type World, partsOf } from './worlds.ts';

/** First names that people really have or had, by where they come from. Each list mixes women and men. */
export const NAMES = {
  castle: `Adela Aldric Alys Anselm Avice Baldwin Beatrix Bertram Cedric Clarice Conrad Edith Edmund Edwin Eleanor
    Emma Ethelred Garrick Gerard Gilbert Godfrey Godwin Gunther Harold Hilda Hubert Isolde Jocelyn Leofric Mabel
    Matilda Merek Mildred Odo Osric Oswald Rowena Rosamund Sybil Tobias Ulric Walter Wenna Wilfred Winifred Wystan`,
  north: `Alva Arne Asger Asta Astrid Bjorn Bodil Dagmar Dagny Einar Eirik Embla Eskil Estrid Freydis Frida Frode Gerda
    Gudrun Gunnar Gunnhild Halvar Harald Helga Hilde Inga Ingrid Ivar Kari Knut Leif Liv Magnus Olaf Ragnar Ragnhild
    Runa Signe Sigrid Sigurd Solveig Sten Sven Thora Torsten Tove Tyra Ulf Yrsa`,
  mist: `Aidan Aine Alwen Angharad Aoife Branwen Brenna Brigid Bronwen Cadoc Caradoc Carys Cormac Declan Deirdre Dilwyn
    Dylan Eira Emrys Enid Eoghan Fergus Fiadh Finn Fionn Gareth Gavin Gwen Gwendolen Idris Isla Kerensa Kenneth
    Lorcan Maeve Mairead Malcolm Morag Morwenna Niall Nia Oisin Orla Owain Rhiannon Rhys Ronan Rowan Saoirse Tegan`,
  harbour: `Alessia Alonso Amadeo Ambra Beatriz Benita Bruno Carmela Catalina Chiara Cosimo Dante Diego Donata Duarte
    Elena Elvira Emilio Enzo Esteban Fabrizio Fiorella Flavia Gaspar Ginevra Giulia Gonzalo Ines Isabella Joaquim
    Lorenzo Lucia Marina Marisol Matteo Mirela Nerina Nico Paloma Paolo Pilar Rafael Ramiro Rosalia Salvatore Sancho
    Silvio Tomas Vittoria Xavier`,
  temple: `Aelia Agathe Alexios Ambrosia Andronicus Antonia Apollonia Aquila Aurelia Bacchis Berenice Caelia Callista
    Cassian Cassius Chloe Claudia Cleon Cornelia Cyrus Damon Daphne Demetria Drusilla Evander Fabia Felix Flavius
    Galen Helena Hector Irene Julia Leander Livia Lucius Lysander Marcella Marcus Melissa Myron Nestor Octavia
    Penelope Phoebe Rufus Sabina Septimus Silvanus Theron Thalia Titus Valeria Xanthe Zeno`,
  steppe: `Agnieszka Alina Anton Bogdan Boris Branka Casimir Darya Dimitri Dobromir Dragan Dunya Elzbieta Fedor Galina
    Goran Grigori Igor Ilya Irina Jadwiga Jaroslav Katya Kazimir Lena Ludmila Marek Maksim Mila Milan Milena Mirko
    Miroslav Natasha Nadia Oksana Oleg Olga Pavel Radek Raisa Rada Sanna Sasha Sergei Svetlana Tatiana Vadim Vasil
    Vera Vesna Yelena Yuri Zoya`,
  sands: `Adil Aida Amina Amir Anahita Asad Aziza Bahram Basma Cyra Darius Dalia Dina Farah Farid Fatima Faris Ghazal
    Habib Hakim Hana Hassan Idris Jamal Jamila Kamil Karim Khalid Laleh Layla Leyla Malik Mansour Mariam Nadir Nasrin
    Nour Omar Parisa Rashid Reza Roxana Safiya Salim Samira Shirin Soraya Tahir Tariq Yasmin Yusuf Zahra Zaynab`,
  empire: `Aiko Akemi Akira Asuka Chiyo Daichi Emi Goro Hana Haru Haruki Hideo Hikari Hiroshi Ichiro Isamu Izumi Jiro
    Kaede Kaito Kasumi Katsuo Keiko Kenji Kiyoshi Kohaku Mariko Masato Mei Michiko Midori Minato Nao Naoko Noboru
    Reiko Ren Ryo Sachiko Sakura Satoshi Shiori Shiro Sora Takeshi Tomoe Yoko Yoshiro Yuki Yumi`,
  today: `Adam Alice Amelia Ben Camille Carla Charlie Chloe Clara Daniel David Diana Elias Ella Eric Eva Felix Grace
    Hugo Ibrahim Ivan Jack Jade Jonas Julia Kevin Laura Leo Lina Lucas Manon Maria Martin Maya Mehdi Mia Nathan Nina
    Noah Oscar Paul Rachel Rose Ruben Sam Sara Simon Sofia Theo Thomas Victor Zoe`,
  stars: `Ada Altair Anya Ari Arlo Atlas Aurora Axel Celeste Cleo Cyan Dax Echo Elara Ezra Io Iris Jax Jett Juno Kai
    Kira Lena Luna Lyra Mara Mika Mira Naya Neo Nia Nico Niko Nova Nyx Onyx Orion Pax Phoenix Quinn Remy Rhea Rigel
    Sable Sol Soren Stella Tao Vega Vesper Xander Zane Zara Zev`,
} as const;
export type NameList = keyof typeof NAMES;
export const NAME_LISTS = Object.keys(NAMES) as NameList[];

/** Where a campaign finds its names. */
export interface NameChoice {
  /** The ready-made lists chosen; none means the one that suits the landscape. */
  readonly lists: readonly NameList[];
  /** Those the reader added. */
  readonly own: readonly string[];
}

/** The names of a campaign, with those of the people in its trash: the players have already heard them. */
export interface Names extends NameChoice {
  readonly thrown: readonly string[];
}

/** How many names are offered at once. */
export const OFFERED = 6;
/** How many names the reader can add. */
export const MAX_OWN_NAMES = 1000;
/** The longest phrase about someone met on the way. */
export const MAX_ABOUT = 300;

/** Finds the list that suits a landscape. */
export function listFor(world: World): NameList {
  const drawn: Partial<Record<World, NameList>> = {
    space: 'stars',
    neon: 'stars',
    ruins: 'today',
    sea: 'harbour',
    jungle: 'temple',
    forest: 'mist',
    desert: 'sands',
    ice: 'north',
    volcano: 'north',
  };
  const parts = partsOf(world);
  if (!parts) return drawn[world] ?? 'castle';
  const { place, building } = parts;
  if (place === 'space' || ['neon', 'spires', 'base'].includes(building)) return 'stars';
  if (building === 'city') return 'today';
  if (place === 'desert' || building === 'palace') return 'sands';
  if (place === 'sea') return 'harbour';
  if (place === 'ice') return 'north';
  if (place === 'forest' || place === 'swamp') return 'mist';
  if (place === 'jungle' || building === 'ruins') return 'temple';
  return 'castle';
}

/** Cuts a name into words, without capitals or accents. */
function wordsOf(name: string): string[] {
  const plain = name.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  return plain.split(/\s+/u).filter(Boolean);
}

/** The names that can still be given: those of the reader, and those of the lists. */
export interface FreeNames {
  readonly own: readonly string[];
  readonly ready: readonly string[];
}

/** Lists the names that can still be given: “Aldric” no longer is once someone is called “Captain Aldric”. */
export function freeNames(
  { lists, own }: NameChoice,
  world: World,
  given: readonly string[],
): FreeNames {
  const heard = given.map((name) => new Set(wordsOf(name)));
  /** Tells whether nobody has this name yet. */
  const isFree = (name: string) =>
    !heard.some((words) => wordsOf(name).every((word) => words.has(word)));
  const chosen = lists.length || own.length ? lists : [listFor(world)];
  const ready = new Set(chosen.flatMap((list) => NAMES[list].split(/\s+/u)));
  return {
    own: own.filter(isFree),
    ready: [...ready].filter((name) => isFree(name) && !own.includes(name)),
  };
}

/**
 * Draws some names, up to half of them from those the reader wrote, and avoids those just shown as long as there are
 * others. `random` gives a number from 0 to 1.
 */
export function drawNames(
  { own, ready }: FreeNames,
  shown: readonly string[],
  random: () => number,
): string[] {
  /** Puts names in any order, those just shown last. */
  const shuffled = (list: readonly string[]) =>
    list
      .map((name) => ({ name, at: random() + (shown.includes(name) ? 1 : 0) }))
      .sort((a, b) => a.at - b.at)
      .map(({ name }) => name);
  const mine = shuffled(own);
  const first = mine.splice(0, OFFERED / 2);
  return [...first, ...shuffled([...mine, ...ready])].slice(0, OFFERED);
}

/** Reads the names the reader wrote, one per line, once each. */
export function readNames(text: string): string[] {
  const lines = text.split('\n').map((line) => line.replace(/\s+/gu, ' ').trim());
  return [...new Set(lines.filter(Boolean))].slice(0, MAX_OWN_NAMES);
}
