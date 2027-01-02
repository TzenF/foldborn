import { Component, computed, inject, input, output, signal } from '@angular/core';
import { type Params, RouterLink } from '@angular/router';
import type { Creature } from '@rules/campaign';
import { MAX_NOTE, type Noted, readNotes } from '@rules/cast';
import { magicOn } from '@rules/truth';
import { Language } from '../../core/language';
import { Drafts, Notes } from '../../core/notes';
import { CreatureToken } from '../../shared/creature-token';
import { ItemFacts } from '../../shared/item-facts';

/** Who a character is, to read while playing, and a field to note what was just learned. Only the game master has it. */
@Component({
  selector: 'app-portrait',
  imports: [RouterLink, CreatureToken, ItemFacts],
  templateUrl: './portrait.html',
  styleUrl: './portrait.scss',
})
export class Portrait {
  readonly campaignId = input.required<string>();
  readonly creature = input.required<Creature>();
  /** Where the sheet must lead back. */
  readonly from = input<Params>({});
  /** What the way back is called; without it, a cross closes the portrait. */
  readonly back = input('');
  readonly noted = output<Noted>();
  readonly closed = output();
  protected readonly t = inject(Language).texts;
  protected readonly drafts = inject(Drafts);
  protected readonly maxNote = MAX_NOTE;
  protected readonly busy = signal(false);
  /** The character whose note could not be kept. */
  protected readonly failed = signal<string | null>(null);
  protected readonly days = computed(() => readNotes(this.creature().sheet.notes));
  /** Sums up the character in one line. */
  protected readonly summary = computed(() => {
    const { player, sheet } = this.creature();
    const rank = sheet.level === null ? '' : this.t().level(sheet.level);
    const role = [sheet.role, rank].filter(Boolean).join(' ');
    return [sheet.species, role, player && this.t().playedByName(player)]
      .filter(Boolean)
      .join(', ');
  });
  /** What is written about who they are; what is empty takes no room. */
  protected readonly traits = computed(() => {
    const { side, sheet } = this.creature();
    const { parts } = this.t().sheet;
    const { traits } = this.t().cast;
    const lines =
      side === 'hero'
        ? (['personality', 'ideals', 'bonds', 'flaws'] as const).map((key) => [
            parts[key],
            sheet[key],
          ])
        : (['personality', 'voice', 'wants', 'hides'] as const).map((key) => [
            traits[key],
            sheet[key],
          ]);
    return lines.flatMap(([name, text]) => (text ? [{ name, text }] : []));
  });
  /** Their magic items, with what each one does. */
  protected readonly magic = computed(() => magicOn(this.creature().sheet));
  private readonly notes = inject(Notes);

  /** Keeps the note on Enter; Shift and Enter begin a new line. */
  protected press(event: KeyboardEvent): void {
    if (event.key !== 'Enter' || event.shiftKey || event.isComposing) return;
    event.preventDefault();
    void this.keep();
  }

  /** Adds what was written to the notes of the character. */
  protected async keep(event?: Event): Promise<void> {
    event?.preventDefault();
    const { id } = this.creature();
    const text = this.drafts.of(id).trim();
    if (!text || this.busy()) return;
    this.busy.set(true);
    this.failed.set(null);
    try {
      const noted = await this.notes.add(id, text);
      this.drafts.set(id, '');
      this.noted.emit(noted);
    } catch {
      this.failed.set(id);
    } finally {
      this.busy.set(false);
    }
  }
}
