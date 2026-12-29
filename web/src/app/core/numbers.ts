const EN = ['', '', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight'];
const FR = ['', '', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit'];

/** Writes a number of people in words, as long as it is said that way. */
export function people(language: 'en' | 'fr', count: number): string {
  return (language === 'en' ? EN : FR)[count] || `${count}`;
}
