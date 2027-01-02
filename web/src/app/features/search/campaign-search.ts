import {
  Component,
  ElementRef,
  afterNextRender,
  afterRenderEffect,
  Injector,
  computed,
  inject,
  input,
  linkedSignal,
  signal,
  viewChild,
} from '@angular/core';
import { type Params, Router } from '@angular/router';
import type { Campaign } from '@rules/campaign';
import {
  type Answer,
  type Entry,
  type FoundKind,
  type PartKind,
  prepare,
  search,
} from '@rules/search';
import { type SheetText, TEXTS } from '@rules/sheet';
import { fileUrl } from '../../core/api';
import { FoundPlace } from '../../core/found-place';
import { Language } from '../../core/language';
import { Marked } from './marked';

/** The kinds shown under the same title. */
const GROUPS = [
  { name: 'story', kinds: ['universe', 'chapter', 'passage'] },
  { name: 'clues', kinds: ['clue'] },
  { name: 'handouts', kinds: ['handout'] },
  { name: 'people', kinds: ['hero', 'other'] },
  { name: 'foes', kinds: ['foe'] },
  { name: 'maps', kinds: ['map'] },
  { name: 'loot', kinds: ['loot', 'shop'] },
] as const satisfies readonly { name: string; kinds: readonly FoundKind[] }[];
/** How many answers a group shows: past that, a second word is faster than reading. */
const MOST = 20;

/**
 * Finds anything written in the campaign, over the page the reader is on: the text found is read at once, and Escape
 * brings back the page as it was. Only the pages of the game master have it.
 */
@Component({
  selector: 'app-search',
  imports: [Marked],
  templateUrl: './campaign-search.html',
  styleUrl: './campaign-search.scss',
})
export class CampaignSearch {
  readonly campaign = input.required<Campaign>();
  /** Where the page that opens must lead back: a map, a fight, a chapter. */
  readonly from = input<Params>({});
  protected readonly t = inject(Language).texts;
  protected readonly fileUrl = fileUrl;
  protected readonly isOpen = signal(false);
  protected readonly isFight = computed(() => !!this.from()['fight']);
  /** What is looked for: it is still there when the search opens again. */
  protected readonly typed = signal('');
  private readonly index = computed(() => (this.isOpen() ? prepare(this.campaign()) : []));
  private readonly answers = computed(() => search(this.index(), this.typed()));
  protected readonly groups = computed(() =>
    GROUPS.flatMap(({ name, kinds }) => {
      const all = this.answers().filter(({ entry }) =>
        (kinds as readonly FoundKind[]).includes(entry.kind),
      );
      if (!all.length) return [];
      return [{ name, answers: all.slice(0, MOST), more: Math.max(0, all.length - MOST) }];
    }),
  );
  /** The answers as they are on the page, from top to bottom. */
  private readonly shown = computed(() => this.groups().flatMap(({ answers }) => answers));
  /** The one being read. */
  protected readonly chosen = linkedSignal<Answer | undefined>(() => this.shown()[0]);
  private readonly router = inject(Router);
  private readonly place = inject(FoundPlace);
  private readonly injector = inject(Injector);
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  private readonly field = viewChild<ElementRef<HTMLInputElement>>('field');
  private readonly reading = viewChild<ElementRef<HTMLElement>>('reading');

  /** Shows the first word found of a long text. */
  constructor() {
    afterRenderEffect(() => {
      this.chosen();
      const reading = this.reading()?.nativeElement;
      if (!reading) return;
      reading.scrollTop = 0;
      const mark = reading.querySelector('mark');
      if (mark && mark.offsetTop > reading.offsetTop + reading.clientHeight)
        mark.scrollIntoView?.({ block: 'center' });
    });
  }

  /** Opens over the page, ready to type. */
  open(): void {
    this.isOpen.set(true);
    this.place.wanted.set(null);
    this.dialog().nativeElement.showModal();
    afterNextRender(() => this.field()?.nativeElement.select(), { injector: this.injector });
  }

  /** Goes back to the page. */
  protected close(): void {
    this.dialog().nativeElement.close();
    this.isOpen.set(false);
  }

  /** Moves through the answers with the arrow keys, and opens one with Enter. */
  protected press(event: KeyboardEvent): void {
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    const chosen = this.chosen();
    if (step) {
      const at = this.shown().findIndex((answer) => answer === chosen);
      const next = this.shown()[at + step];
      if (next) this.chosen.set(next);
      const { nativeElement } = this.dialog();
      afterNextRender(
        () =>
          nativeElement.querySelector('[aria-current="true"]')?.scrollIntoView?.({
            block: 'nearest',
          }),
        { injector: this.injector },
      );
    } else if (event.key === 'Enter' && chosen) void this.go(chosen);
    else return;
    event.preventDefault();
  }

  /** Finds the part that shows why this place answers, when its title does not. */
  protected partOf({ parts }: Answer) {
    return parts.find(({ spans }) => spans.length);
  }

  /** Names a part; the text of a passage needs no name. */
  protected nameOf(kind: PartKind): string {
    const { search: words, sheet } = this.t();
    return isSheetText(kind) ? sheet.parts[kind] : words.parts[kind];
  }

  /** Reads how a chapter starts, when nothing else is written about it. */
  protected openingOf({ kind, id }: Entry): string {
    if (kind !== 'chapter') return '';
    return this.chapter(id)?.passages.find(({ text }) => text.trim())?.text ?? '';
  }

  /** Finds the picture of a handout. */
  protected pictureOf({ kind, id, chapterId }: Entry): string | null {
    if (kind !== 'handout') return null;
    return this.chapter(chapterId)?.handouts.find((one) => one.id === id)?.imageId ?? null;
  }

  /** Says where a place is in the campaign, or what is known about it. */
  protected whereIs({ kind, id, chapterId }: Entry): string {
    const words = this.t().search;
    const chapter = this.chapter(chapterId);
    if (kind === 'clue') {
      const clue = chapter?.clues.find((one) => one.id === id);
      if (!clue?.found) return words.notFound;
      const there = this.chapter(clue.foundIn);
      return there ? words.foundIn(there.name) : words.found;
    }
    if (kind === 'loot') {
      const { loot, creatures } = this.campaign();
      const heroId = loot.find((one) => one.id === id)?.heroId;
      const hero = creatures.find((one) => one.id === heroId);
      return hero ? words.carriedBy(hero.name) : words.kinds.loot;
    }
    return chapter ? words.inside(chapter.name) : words.kinds[kind];
  }

  /** Opens the exact place, on its own page. */
  protected async go({ entry, parts }: Answer): Promise<void> {
    const { kind, id, chapterId, at } = entry;
    const base = ['/campaigns', this.campaign().id];
    /** Leads to a page of the campaign, and to a place on it. */
    const open = (path: readonly string[], place: string | null, queryParams: Params = {}) => {
      this.close();
      this.place.wanted.set(place);
      return this.router.navigate([...base, ...path], { queryParams });
    };
    const { map, fight, pawn } = this.from();
    switch (kind) {
      case 'universe':
        await open(['settings'], 'universe');
        break;
      case 'chapter':
        await open(['chapters', id], null, { map, fight, pawn });
        break;
      case 'passage':
        await open(['chapters', id], `passage:${at}`, { map, fight, pawn });
        break;
      case 'clue':
      case 'handout':
        await open(['chapters', chapterId!], `${kind}:${id}`, { map, fight, pawn });
        break;
      case 'map':
        await open(['maps', id], null);
        break;
      case 'loot':
        await open(['loot'], `loot:${id}`, { map, fight, pawn });
        break;
      case 'shop':
        await open(['shops', id], null, { map, fight, pawn });
        break;
      default: {
        const part = parts.find(({ spans }) => spans.length)?.kind;
        const place = part && `sheet:${part === 'secret' ? 'item' : part}`;
        const pages = kind === 'hero' ? 'heroes' : 'foes';
        await open([pages, id], place ?? null, this.from());
      }
    }
  }

  /** Finds a chapter by its id. */
  private chapter(id: string | null) {
    return this.campaign().chapters.find((one) => one.id === id);
  }
}

/** Tells whether a part is one of the long texts of a sheet, which already have their name there. */
function isSheetText(kind: PartKind): kind is SheetText {
  return (TEXTS as readonly PartKind[]).includes(kind);
}
