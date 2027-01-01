import { lighthouse } from '@demo/lighthouse';
import { COMMON_LANGUAGES, RARE_LANGUAGES } from '@rules/languages';
import { MODELS } from '@rules/models';
import { MONSTERS } from '@rules/monster-list';
import { KINDS, SIZES } from '@rules/monsters';
import { readyChoices } from '@rules/ready';
import { readySpells } from '@rules/ready-spells';
import { DEMO_TEXTS } from '../../demo/demo-texts';
import { EN } from './texts';

/** The British spellings that could slip in: the whole interface is written in American English. */
const BRITISH = new RegExp(
  `\\b(?:${[
    '\\w*(?:arm|behavi|col|end[ea]v|fav|flav|harb|hon|hum|lab|neighb|od|parl|rum|sav|splend|val|vap|vig)our\\w*',
    '\\w*(?:apolog|author|civil|custom|memor|organ|patron|priorit|real|recogn|special|summar|symbol|util)is(?:e|ed|es|ing|ation|ations)',
    '(?:anal|paral)ys(?:e|ed|es|ing)',
    '(?:cent|fib|lit|lust|meag|manoeuv|sab|scept|somb|spect|theat)res?',
    '(?:de|of|pre)fence\\w*',
    'licen[c]es?|grey\\w*|plough\\w*|mould\\w*|storeys?|kerbs?|tyres?|cosy|sceptic\\w*|sulphur\\w*',
    '(?:cancel|channel|jewel|label|level|marvel|model|quarrel|signal|travel|unravel)l(?:ed|er|ers|ing|ery)',
    'catalogues?|cheques?|programmes?|judgement|skilful\\w*|wilful\\w*|ageing',
    '(?:burn|dream|lean|leap|learn|spel|spoil)t|whilst|amongst|(?:to|after|for|back)wards',
  ].join('|')})\\b`,
  'giu',
);
/** Names, which are never translated. */
const NAMES = /Greycliff/gu;

/** Writes everything a table of texts says, the sentences made by a function included. */
function wordsOf(texts: unknown): string {
  if (typeof texts === 'function') {
    // Only what is between quotes: the names used in the code are not read by anyone.
    return [...String(texts).matchAll(/(['"`])((?:\\.|(?!\1).)*)\1/gsu)]
      .map((one) => one[2])
      .join('\n');
  }
  if (Array.isArray(texts)) return texts.map(wordsOf).join('\n');
  if (texts && typeof texts === 'object') return Object.values(texts).map(wordsOf).join('\n');
  return typeof texts === 'string' ? texts : '';
}

/** Finds the British words of some texts. */
const british = (texts: unknown): string[] => [
  ...new Set(wordsOf(texts).replace(NAMES, '').match(BRITISH) ?? []),
];

/** Keeps the English half of a table written in both languages. */
function english(table: unknown): unknown {
  if (Array.isArray(table)) {
    const isBoth = table.length === 2 && table.every((one) => typeof one === 'string');
    return isBoth ? table[0] : table.map(english);
  }
  return table && typeof table === 'object' ? Object.values(table).map(english) : table;
}

describe('The spelling', () => {
  it('knows a British word when it sees one, even in a function', () => {
    const name = 'x';
    expect(
      british({
        a: 'Animated armour',
        b: [() => `The colours of ${name}`],
        c: 'Recognised metres',
      }),
    ).toEqual(['armour', 'colours', 'Recognised']);
    expect(british('Armor, four hours, a sword, the exercise, a promise, forward')).toEqual([]);
  });

  it.each([
    ['the interface', EN],
    ['the demo', DEMO_TEXTS.en],
    ['the campaign of the demo', lighthouse('en')],
    ['the enemies', english([MONSTERS, KINDS, SIZES])],
    ['the maps', english(MODELS)],
    ['the languages', english([COMMON_LANGUAGES, RARE_LANGUAGES])],
    ['the species, classes and backgrounds', readyChoices('en')],
    ['the spells', readySpells('en')],
  ])('is American in %s', (_, texts) => {
    expect(wordsOf(texts).length).toBeGreaterThan(50);
    expect(british(texts)).toEqual([]);
  });
});
