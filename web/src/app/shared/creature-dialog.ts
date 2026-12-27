import { Component, ElementRef, computed, inject, output, signal, viewChild } from '@angular/core';
import { type Creature, FIGURES, type Figure, MAX_NAME, type Side } from '@rules/campaign';
import { FOE_KEYS, type FoeKey, readyFoe } from '@rules/foes';
import { EMPTY_SHEET } from '@rules/sheet';
import { Api } from '../core/api';
import { Language } from '../core/language';
import { CreatureToken } from './creature-token';
import { Source } from './source';

/** What the new creature starts from. */
type Start = Pick<Creature, 'name' | 'figure' | 'imageId' | 'sheet'>;

const BLANK: Start = { name: '', figure: FIGURES[0], imageId: null, sheet: EMPTY_SHEET };

/** The form that adds someone to a campaign: a player, an enemy, or neither. An enemy can start from another one. */
@Component({
  selector: 'app-creature-dialog',
  imports: [CreatureToken, Source],
  templateUrl: './creature-dialog.html',
  styleUrl: './creature-dialog.scss',
})
export class CreatureDialog {
  readonly added = output<Creature>();
  private readonly language = inject(Language);
  protected readonly t = this.language.texts;
  protected readonly figures = FIGURES;
  protected readonly maxName = MAX_NAME;
  protected readonly side = signal<Side>('hero');
  /** What the form is called, and the name it asks for. */
  protected readonly titles = computed(() => {
    const t = this.t();
    if (this.side() === 'hero') return { add: t.addHero, name: t.heroName };
    if (this.side() === 'other') return { add: t.fight.addOther, name: t.fight.otherName };
    return { add: t.addFoe, name: t.foeName };
  });
  /** The enemies of the campaign, that can be copied. */
  protected readonly mine = signal<readonly Creature[]>([]);
  protected readonly start = signal(BLANK);
  /** The ready-made enemies, in the order of the reader's alphabet. */
  protected readonly ready = computed(() => {
    const { names } = this.t().foe;
    return [...FOE_KEYS].sort((a, b) => names[a].localeCompare(names[b], this.language.code()));
  });
  protected readonly failed = signal(false);
  protected readonly busy = signal(false);
  private readonly api = inject(Api);
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  private readonly form = viewChild.required<ElementRef<HTMLFormElement>>('form');
  private campaignId = '';

  /** Opens the form empty, for one side of the fight. */
  open(campaignId: string, side: Side, mine: readonly Creature[] = []): void {
    this.campaignId = campaignId;
    this.side.set(side);
    this.mine.set(mine);
    this.start.set(BLANK);
    this.failed.set(false);
    this.form().nativeElement.reset();
    this.dialog().nativeElement.showModal();
  }

  /** Closes the form without adding anything. */
  protected close(): void {
    this.dialog().nativeElement.close();
  }

  /** Fills in the form from a ready-made enemy, or from one of the campaign. */
  protected startFrom(event: Event): void {
    const [kind, key] = (event.target as HTMLSelectElement).value.split(':') as [string, string];
    const model = this.mine().find(({ id }) => id === key);
    if (kind === 'ready')
      this.start.set({ ...readyFoe(key as FoeKey, this.language.code()), imageId: null });
    else if (model) {
      const name = this.t().foe.copyOf(model.name).slice(0, MAX_NAME);
      this.start.set({ ...model, name });
    } else this.start.set(BLANK);
    const { name, figure } = this.start();
    const { elements } = this.form().nativeElement;
    (elements.namedItem('name') as HTMLInputElement).value = name;
    (elements.namedItem('figure') as RadioNodeList).value = figure;
  }

  /** Saves the creature, then tells the page about it. */
  protected async submit(event: Event): Promise<void> {
    event.preventDefault();
    if (this.busy()) return;
    const data = new FormData(this.form().nativeElement);
    const { figure: before, imageId, sheet } = this.start();
    const figure = data.get('figure') as Figure;
    this.busy.set(true);
    this.failed.set(false);
    try {
      const creature = await this.api.addCreature(this.campaignId, {
        side: this.side(),
        name: String(data.get('name')).trim(),
        figure,
        imageId: figure === before ? imageId : null, // choosing another silhouette replaces the picture
        sheet,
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
