import {
  type Chapter,
  type Choice,
  EMPTY_CHAPTER,
  MAX_CHOICES,
  type NewChapter,
  decides,
  justAdded,
} from '@rules/story';

/** A chapter that will exist once the decision is saved. */
export interface Fresh {
  readonly id: string;
  /** What the reader typed; empty keeps the name it was given. */
  readonly name: string;
  readonly given: string;
}

/** A decision being written: nothing is in the database before the reader accepts it. */
export interface Draft {
  /** The chapter it comes after. */
  readonly from: string;
  readonly question: string;
  readonly choices: readonly Choice[];
  readonly fresh: readonly Fresh[];
  readonly changed: boolean;
}

/** Opens the decision of a chapter. A new one starts with two ways out, so that the tree forks at once. */
export function openDraft(chapter: Chapter, more: boolean, named: (rank: number) => string): Draft {
  let draft: Draft = {
    from: chapter.id,
    question: chapter.question,
    choices: chapter.choices,
    fresh: [],
    changed: false,
  };
  if (more) draft = addChoice(draft, named);
  if (!decides(chapter)) while (draft.choices.length < 2) draft = addChoice(draft, named);
  // Looking is not writing: what the page suggests is only saved once the reader accepts it.
  return { ...draft, changed: false };
}

/** Adds a choice that leads to a new chapter. */
export function addChoice(draft: Draft, named: (rank: number) => string): Draft {
  if (draft.choices.length >= MAX_CHOICES) return draft;
  return lead(
    { ...draft, choices: [...draft.choices, { text: '', to: null, taken: false }] },
    draft.choices.length,
    named,
  );
}

/** Leads a choice to a chapter that does not exist yet. */
export function lead(draft: Draft, at: number, named: (rank: number) => string): Draft {
  const fresh = { id: crypto.randomUUID(), name: '', given: named(draft.fresh.length + 1) };
  return { ...change(draft, at, { to: fresh.id }), fresh: [...draft.fresh, fresh] };
}

/** Changes a part of one choice. */
export function change(draft: Draft, at: number, part: Partial<Choice>): Draft {
  const choices = draft.choices.map((choice, now) =>
    now === at ? { ...choice, ...part } : choice,
  );
  return { ...draft, choices, changed: true };
}

/** Lists the chapters to add: those that a choice still leads to. */
export function chaptersToAdd({ choices, fresh }: Draft): NewChapter[] {
  return fresh
    .filter(({ id }) => choices.some(({ to }) => to === id))
    .map(({ id, name, given }) => ({ ...EMPTY_CHAPTER, id, name: name.trim() || given }));
}

/** Shows the story as it will be with the decision. */
export function withDraft(chapters: readonly Chapter[], draft: Draft): Chapter[] {
  const known = new Set(chapters.map(({ id }) => id));
  return [
    ...chapters.map((chapter) =>
      chapter.id === draft.from ? { ...chapter, ...contentOf(draft) } : chapter,
    ),
    ...chaptersToAdd(draft)
      .filter(({ id }) => !known.has(id))
      .map((chapter) => ({ ...justAdded(chapter), version: 0 })),
  ];
}

/** Reads what the decision changes in its chapter. */
export function contentOf({ question, choices }: Draft): Partial<Chapter> {
  return { question: question.trim(), choices, ...(choices.length ? { ending: false } : {}) };
}

/** Tells whether the reader wrote something that would be lost. */
export function isWritten({ changed, question, choices, fresh }: Draft): boolean {
  return (
    changed &&
    [question, ...choices.map(({ text }) => text), ...fresh.map(({ name }) => name)].some(Boolean)
  );
}
