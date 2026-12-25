import type { PlayersView, SeenPawn } from '@rules/players-view';
import type { Texts } from '../../core/texts';
import type { Sign } from '../../shared/board-view';
import type { Token } from '../../shared/tokens';
import type { Place } from './turns';

/** Gathers the words the players read about a pawn: how it is doing, then its states. */
export function wordsOf({ said, word, states }: SeenPawn, { fight }: Texts): string {
  const main = said || (word ? fight.words[word] : '');
  return [main, ...states].filter(Boolean).join(', ');
}

/** Prepares the pawns the players see. */
export function seenTokens(view: PlayersView, texts: Texts): Token[] {
  return view.pawns.map((pawn) => {
    const { id, x, y, size, label, out } = pawn;
    return {
      id,
      x,
      y,
      size,
      label,
      out,
      look: pawn,
      hidden: false,
      top: out ? '' : wordsOf(pawn, texts),
    };
  });
}

/** Prepares the traps the players have found. */
export function seenSigns(view: PlayersView): Sign[] {
  return view.traps.map((cell) => ({ ...cell, kind: 'trap', shown: true }));
}

/** Prepares the turns the players know of. */
export function seenPlaces({ pawns, fight }: PlayersView): Place[] {
  return (fight?.order ?? []).flatMap((id) => {
    const pawn = pawns.find((one) => one.id === id);
    return pawn ? { id, look: pawn, label: pawn.label, hidden: false } : [];
  });
}
