import { type Chapter, dateOf, pagesOf } from '@rules/story';
import { type Language, today } from '../../core/language';

/** Says where a chapter stands: played, planned, the next one, or how much of it is written. */
export function stateOf(chapter: Chapter, next: Chapter | undefined, language: Language): string {
  const { tale } = language.texts();
  const now = today();
  const date = dateOf(chapter, now);
  if (date) {
    const day = language.day(date);
    if (date < now) return tale.played(day);
    return next?.id === chapter.id ? tale.coming(day) : tale.planned(day);
  }
  const pages = pagesOf(chapter);
  return pages ? tale.pages(pages) : tale.unwritten;
}
