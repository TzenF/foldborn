import { Component, ElementRef, computed, inject, output, signal, viewChild } from '@angular/core';
import { type Creature, FIGURES, type Figure, MAX_NAME, type Side } from '@rules/campaign';
import { EMPTY_SHEET } from '@rules/sheet';
import { Api } from '../core/api';
import { Language } from '../core/language';
import { CreatureToken } from './creature-token';

/** Who can be added with a name only. An enemy has a page of its own. */
type Simple = Exclude<Side, 'foe'>;

/** The form that adds someone to a campaign: a player, or someone who is neither a player nor an enemy. */
@Component({
  selector: 'app-creature-dialog',
  imports: [CreatureToken],
  templateUrl: './creature-dialog.html',
  styleUrl: './creature-dialog.scss',
})
export class CreatureDialog {
  readonly added = output<Creature>();
  protected readonly t = inject(Language).texts;
  protected readonly figures = FIGURES;
  protected readonly maxName = MAX_NAME;
  protected readonly side = signal<Simple>('hero');
  /** What the form is called, and the name it asks for. */
  protected readonly titles = computed(() => {
    const t = this.t();
    return this.side() === 'hero'
      ? { add: t.addHero, name: t.heroName }
      : { add: t.fight.addOther, name: t.fight.otherName };
  });
  protected readonly failed = signal(false);
  protected readonly busy = signal(false);
  private readonly api = inject(Api);
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  private readonly form = viewChild.required<ElementRef<HTMLFormElement>>('form');
  private campaignId = '';

  /** Opens the form empty, for a player or for someone else. */
  open(campaignId: string, side: Simple): void {
    this.campaignId = campaignId;
    this.side.set(side);
    this.failed.set(false);
    this.form().nativeElement.reset();
    this.dialog().nativeElement.showModal();
  }

  /** Closes the form without adding anything. */
  protected close(): void {
    this.dialog().nativeElement.close();
  }

  /** Saves the creature, then tells the page about it. */
  protected async submit(event: Event): Promise<void> {
    event.preventDefault();
    if (this.busy()) return;
    const data = new FormData(this.form().nativeElement);
    this.busy.set(true);
    this.failed.set(false);
    try {
      const creature = await this.api.addCreature(this.campaignId, {
        side: this.side(),
        name: String(data.get('name')).trim(),
        figure: data.get('figure') as Figure,
        imageId: null,
        sheet: EMPTY_SHEET,
      });
      this.close();
      this.added.emit(creature);
    } catch {
      this.failed.set(true);
    } finally {
      this.busy.set(false);
    }
  }
}
