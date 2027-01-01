import { describe, expect, it } from 'vitest';
import { spansIn } from '../src/words.ts';

/** Shows what is found between brackets. */
function marked(name: string, typed: string): string | null {
  const spans = spansIn(name, typed);
  return (
    spans &&
    [...name]
      .map((letter, at) => {
        const open = spans.some(({ start }) => start === at) ? '[' : '';
        return `${open}${letter}${spans.some(({ end }) => end === at + 1) ? ']' : ''}`;
      })
      .join('')
  );
}

describe('a name searched in a list', () => {
  it('is found without its accents or capitals, even inside a word', () => {
    expect(marked('Loup sanguinaire', 'LOUP')).toBe('[Loup] sanguinaire');
    expect(marked('Werewolf', 'wolf')).toBe('Were[wolf]');
    expect(marked('Élan géant', 'geant')).toBe('Élan [géant]');
    expect(marked('Loup', 'loups')).toBe('[Loup]');
  });

  it('holds every word typed, in any order', () => {
    expect(marked('Jeune dragon rouge', 'rouge dragon')).toBe('Jeune [dragon] [rouge]');
    expect(marked('Jeune dragon rouge', 'dragon bleu')).toBeNull();
    expect(marked('Goule', '')).toBe('Goule');
    expect(marked('', 'wolf')).toBeNull();
  });
});
