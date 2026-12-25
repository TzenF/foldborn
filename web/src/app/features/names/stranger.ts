import {
  Component,
  booleanAttribute,
  ElementRef,
  computed,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import type { Campaign, Creature, Figure, NewCreature } from '@rules/campaign';
import {
  MAX_ABOUT,
  NAMES,
  NAME_LISTS,
  type NameList,
  drawNames,
  freeNames,
  listFor,
  readNames,
} from '@rules/names';
import { EMPTY_SHEET } from '@rules/sheet';
import type { Chapter } from '@rules/story';
import { Api } from '../../core/api';
import { Language } from '../../core/language';

/** Someone who was just added, and the version of the chapter they joined, when the server put them there. */
export interface Added {
  readonly creature: Creature;
  readonly into?: Pick<Chapter, 'id' | 'version'>;
}

/** The first look of someone met on the way; it can be changed on their sheet. */
const LOOKS: readonly Figure[] = ['monk', 'rogue', 'mage', 'archer'];
const LATER_LOOKS: readonly Figure[] = ['scav', 'trooper', 'rogue'];

/** Shows a few names of each list, to know what it holds. */
const EXAMPLES = Object.fromEntries(
  NAME_LISTS.map((list) => {
    const names = NAMES[list].split(/\s+/);
    return [list, [names[1], names[14], names[29]].join(', ')];
  }),
) as Record<NameList, string>;

/** Gives a name to someone the game master had not planned: six names, a click, and they are in the chapter. */
@Component({
  selector: 'app-stranger',
  templateUrl: './stranger.html',
  styleUrl: './stranger.scss',
})
export class Stranger {
  readonly campaign = input.required<Campaign>();
  /** The chapter they join, when this page does not write that chapter. */
  readonly chapter = input<Chapter>();
  /** The page puts them in its chapter by itself. */
  readonly isInChapter = input(false, { transform: booleanAttribute });
  readonly added = output<Added>();
  readonly chose = output<Pick<Campaign, 'names'>>();
  protected readonly t = inject(Language).texts;
  protected readonly longest = MAX_ABOUT;
  protected readonly lists = NAME_LISTS;
  protected readonly examples = EXAMPLES;
  protected readonly offered = signal<readonly string[]>([]);
  protected readonly picked = signal('');
  protected readonly about = signal('');
  protected readonly isBusy = signal(false);
  protected readonly hasFailed = signal(false);
  /** The lists are being chosen. */
  protected readonly isChoosing = signal(false);
  protected readonly chosen = signal<readonly NameList[]>([]);
  protected readonly written = computed(() => this.campaign().names.own.join('\n'));
  private readonly api = inject(Api);
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  /** Opens with six new names. */
  open(): void {
    this.offered.set([]);
    this.about.set('');
    this.isChoosing.set(false);
    this.hasFailed.set(false);
    this.draw();
    this.dialog().nativeElement.showModal();
  }

  /** Closes without adding anyone. */
  protected close(): void {
    this.dialog().nativeElement.close();
  }

  /** Draws other names, never one that someone of the campaign already has. */
  protected draw(names = this.campaign().names): void {
    const { creatures, world } = this.campaign();
    const given = [...names.thrown, ...creatures.map(({ name }) => name)];
    this.offered.set(drawNames(freeNames(names, world, given), this.offered(), Math.random));
    this.picked.set('');
  }

  /** Shows the lists; those used until now are ticked. */
  protected chooseLists(): void {
    const { names, world } = this.campaign();
    this.chosen.set(names.lists.length || names.own.length ? names.lists : [listFor(world)]);
    this.hasFailed.set(false);
    this.isChoosing.set(true);
  }

  /** Ticks a list, or unticks it. */
  protected toggle(list: NameList): void {
    this.chosen.update((lists) =>
      lists.includes(list) ? lists.filter((other) => other !== list) : [...lists, list],
    );
  }

  /** Keeps the lists for the whole campaign, then draws from them. */
  protected async keepLists(event: Event, own: string): Promise<void> {
    event.preventDefault();
    await this.ask(async () => {
      const choice = { lists: this.chosen(), own: readNames(own) };
      const kept = await this.api.chooseNames(this.campaign().id, choice);
      this.chose.emit(kept);
      this.offered.set([]);
      this.draw(kept.names);
      this.isChoosing.set(false);
    });
  }

  /** Adds the one who was named to the campaign, and to the chapter. */
  protected async add(event: Event): Promise<void> {
    event.preventDefault();
    if (!this.picked()) return;
    await this.ask(async () => {
      const person = this.person();
      const into = this.chapter();
      if (into) {
        const { creature, version } = await this.api.addToChapter(into.id, person);
        this.added.emit({ creature, into: { id: into.id, version } });
      } else this.added.emit({ creature: await this.api.addCreature(this.campaign().id, person) });
      this.close();
    });
  }

  /** Describes the one who was named. */
  private person(): NewCreature {
    const { names, world } = this.campaign();
    const isLater = [...names.lists, ...(names.lists.length ? [] : [listFor(world)])].every(
      (list) => list === 'stars' || list === 'today',
    );
    const looks = isLater ? LATER_LOOKS : LOOKS;
    return {
      side: 'other',
      name: this.picked(),
      figure: looks[Math.floor(Math.random() * looks.length)]!,
      imageId: null,
      sheet: { ...EMPTY_SHEET, personality: this.about().trim() },
    };
  }

  /** Asks the server for something once at a time, and says when it failed. */
  private async ask(work: () => Promise<void>): Promise<void> {
    if (this.isBusy()) return;
    this.isBusy.set(true);
    this.hasFailed.set(false);
    try {
      await work();
    } catch {
      this.hasFailed.set(true);
    } finally {
      this.isBusy.set(false);
    }
  }
}
