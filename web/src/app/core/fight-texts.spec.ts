import { conditionOf } from '@rules/conditions';
import { EN, FR } from './texts';

describe('the words of a fight', () => {
  it.each(['en', 'fr'] as const)('never call how one is doing like a state, in %s', (language) => {
    const { words, isDying, defeated } = { en: EN, fr: FR }[language].fight;
    const said = [...Object.values(words), isDying, defeated];
    expect(new Set(Object.values(words)).size).toBe(3);
    for (const word of said) expect([word, conditionOf(word)]).toEqual([word, null]);
  });
});
