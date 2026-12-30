import { type Sheet, SKILL_NAMES, ABILITIES, COINS, signed, valueOf } from '@rules/sheet';
import { readNotes } from '@rules/cast';
import type { EN } from '../../../core/texts';

/** The parts of a sheet folded on a phone, in the order they are used at the table. */
export type SheetPart =
  | 'attacks'
  | 'spells'
  | 'rest'
  | 'abilities'
  | 'skills'
  | 'capacities'
  | 'equipment'
  | 'notes'
  | 'extras'
  | 'received'
  | 'story';

/** A folded part: its title, and what matters in it, in one line. */
export interface Folded {
  readonly part: SheetPart;
  readonly title: string;
  readonly summary: string;
}

/** Sums up every part of a sheet, each in one line. */
export function foldedParts(sheet: Sheet, pdfName: string, texts: typeof EN): Folded[] {
  const { sheet: t } = texts;
  const { folded } = t;
  const free = sheet.slots.reduce((sum, { max, used }) => sum + max - used, 0);
  const hasSlots = sheet.slots.some(({ max }) => max);
  const trained = SKILL_NAMES.filter((skill) => sheet.skills[skill]).length;
  const scores = ABILITIES.map((ability) => ({
    name: t.abilities[ability].slice(0, 3),
    bonus: valueOf(sheet, `mod.${ability}`),
  }));
  const coins = COINS.filter((coin) => sheet.coins[coin]);
  // The year of today goes without saying.
  const lastDay = readNotes(sheet.notes)
    .find(({ day }) => day)
    ?.day.replace(new RegExp(`,? ${new Date().getFullYear()}$`, 'u'), '');
  /** Puts words side by side, or says that there is nothing yet. */
  const list = (words: readonly string[]) => words.filter(Boolean).join(', ') || folded.nothing;
  return [
    {
      part: 'attacks',
      title: t.attacks,
      summary: list(sheet.attacks.map(({ name, bonus }) => `${name} ${bonus}`.trim())),
    },
    {
      part: 'spells',
      title: t.spells,
      summary: list([
        sheet.spells.length ? t.spellCount(sheet.spells.length) : '',
        hasSlots ? folded.freeSlots(free) : '',
      ]),
    },
    { part: 'rest', title: folded.rest, summary: folded.restOf(sheet.hitDice.trim()) },
    {
      part: 'abilities',
      title: folded.abilities,
      summary: list(
        scores.map(({ name, bonus }) => (bonus === null ? '' : `${name} ${signed(bonus)}`)),
      ),
    },
    {
      part: 'skills',
      title: t.skillsTitle,
      summary: folded.skills(trained, valueOf(sheet, 'passive')),
    },
    { part: 'capacities', title: t.capacities, summary: folded.capacities },
    {
      part: 'equipment',
      title: t.equipment,
      summary: list([
        sheet.items.length ? folded.items(sheet.items.length) : '',
        ...coins.map((coin) => `${sheet.coins[coin]} ${folded.coins[coin]}`),
      ]),
    },
    { part: 'notes', title: folded.notes, summary: folded.neverShown(lastDay) },
    {
      part: 'extras',
      title: t.extras,
      summary: list(sheet.extras.map(({ name, value }) => `${name} ${value}`.trim())),
    },
    { part: 'received', title: t.received, summary: pdfName || folded.noPdf },
    { part: 'story', title: t.storyTitle, summary: folded.story },
  ];
}
