import {
  Component,
  DestroyRef,
  ElementRef,
  computed,
  effect,
  inject,
  input,
  linkedSignal,
  signal,
  untracked,
  viewChild,
  viewChildren,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { type Campaign, type Creature, MAX_NAME } from '@rules/campaign';
import { type Noted, withNote } from '@rules/cast';
import { type Extras, lastTime, withExtras } from '@rules/clues';
import {
  type Chapter,
  type Choice,
  EMPTY_CHAPTER,
  EMPTY_PASSAGE,
  MAX_CHOICES,
  MAX_DATES,
  MAX_PASSAGES,
  type Passage,
  followersOf,
  justAdded,
  leadTo,
  takeChoice,
} from '@rules/story';
import { Api } from '../../core/api';
import { ChapterSave, canLeave } from '../../core/autosave';
import { FoundPlace } from '../../core/found-place';
import { Language, today } from '../../core/language';
import { Loaded } from '../../core/loaded';
import { CreatureToken } from '../../shared/creature-token';
import { cursor } from '../../shared/cursor';
import { TextField } from '../../shared/fields';
import { Place } from '../../shared/place';
import { Problem } from '../../shared/problem';
import { SaveStatusLine } from '../../shared/save-status';
import { WayBack } from '../../shared/way-back';
import { pictureOf } from '../../shared/worlds';
import { Portrait } from '../cast/portrait';
import { ClueList } from '../clues/clue-list';
import { ChapterHandouts } from '../handouts/chapter-handouts';
import { NoteLoot } from '../loot/note-loot';
import { CampaignBar } from '../campaign/campaign-bar';
import { ChapterCast } from './chapter-cast';
import { ChapterMaps } from './chapter-maps';

/** The value of the choice « a new chapter » in the list of destinations. */
const NEW = 'new';
/** No game is older. A browser gives the year 0002 as soon as the 2 of 2026 is typed: that is not a date yet. */
const FIRST_DAY = '1970-01-01';

/** A chapter, ready for the session: its text, its maps, its enemies, and where it can lead. */
@Component({
  selector: 'app-chapter',
  imports: [
    RouterLink,
    CampaignBar,
    ChapterCast,
    ChapterHandouts,
    ChapterMaps,
    ClueList,
    NoteLoot,
    Portrait,
    CreatureToken,
    Place,
    Problem,
    SaveStatusLine,
    TextField,
    WayBack,
  ],
  templateUrl: './chapter.html',
  styleUrl: './chapter.scss',
  host: { '[attr.data-world]': 'campaign.value()?.world' },
})
export class ChapterPage {
  readonly id = input.required<string>();
  readonly chapterId = input.required<string>();
  /** The map, or the fight, that the reader left to look something up here. */
  readonly map = input<string>();
  readonly fight = input<string>();
  readonly pawn = input<string>();
  /** The character to show first, when coming back from its sheet. */
  readonly who = input<string>();
  protected readonly t = inject(Language).texts;
  protected readonly pictureOf = pictureOf;
  protected readonly NEW = NEW;
  protected readonly limits = {
    name: MAX_NAME,
    passages: MAX_PASSAGES,
    choices: MAX_CHOICES,
    dates: MAX_DATES,
  };
  protected readonly campaign = new Loaded<Campaign>();
  protected readonly save = signal<ChapterSave | null>(null);
  protected readonly chapter = computed(() => this.save()?.current() ?? null);
  protected readonly failed = signal(false);
  /** The chapters of the story, with this one as it is written now. */
  private readonly chapters = computed(() => {
    const now = this.chapter();
    const all = this.campaign.value()?.chapters ?? [];
    return all.map((other) => (now && other.id === now.id ? now : other));
  });
  /** The campaign with this chapter as it is written now: what was just typed can be found. */
  protected readonly written = computed(() => {
    const [campaign, now] = [this.campaign.value(), this.chapter()];
    return (
      campaign && {
        ...campaign,
        chapters: campaign.chapters.map((one) =>
          one.id === now?.id ? { ...now, clues: one.clues, handouts: one.handouts } : one,
        ),
      }
    );
  });
  /** The chapters and the choices that lead here. */
  protected readonly before = computed(() =>
    this.chapters().flatMap((from) =>
      from.choices
        .filter(({ to }) => to === this.chapterId())
        .map(({ text }) => ({ id: from.id, name: from.name, text })),
    ),
  );
  /** True when a chapter leads here: there is something to tell again before starting. */
  protected readonly hasLast = computed(
    () => !!lastTime(this.chapterId(), this.chapters(), today()),
  );
  /** This chapter with its clues and its pictures, which are saved apart from its text. */
  protected readonly kept = computed(() =>
    this.campaign.value()?.chapters.find(({ id }) => id === this.chapterId()),
  );
  protected readonly isStart = computed(() => this.chapters()[0]?.id === this.chapterId());
  protected readonly followers = computed(() => followersOf(this.chapterId(), this.chapters()));
  /** The chapters this one could come after: those it does not lead to. */
  protected readonly leaders = computed(() => {
    const mine = this.chapterId();
    const chapters = this.chapters();
    return chapters.filter(
      ({ id, choices }) =>
        id !== mine &&
        choices.length < MAX_CHOICES &&
        followersOf(id, chapters).some((follower) => follower.id === mine),
    );
  });
  /** The enemies waiting on the maps of this chapter. */
  protected readonly foes = computed(() => {
    const mapIds = this.chapter()?.mapIds ?? [];
    const maps = this.campaign.value()?.maps.filter(({ id }) => mapIds.includes(id)) ?? [];
    const ids = new Set(maps.flatMap(({ pawns }) => pawns.map(({ creatureId }) => creatureId)));
    return (this.campaign.value()?.creatures ?? []).filter(
      ({ id, side }) => side === 'foe' && ids.has(id),
    );
  });
  /** The character whose portrait is open, beside the text. */
  protected readonly known = linkedSignal<string | null>(() => this.who() ?? null);
  protected readonly person = computed(() =>
    this.campaign.value()?.creatures.find(({ id }) => id === this.known()),
  );
  private readonly api = inject(Api);
  private readonly router = inject(Router);
  private readonly titles = viewChildren<ElementRef<HTMLElement>>('title');
  private readonly passageAdder = viewChild<ElementRef<HTMLElement>>('passageAdder');
  private readonly newDate = viewChild<ElementRef<HTMLElement>>('newDate');
  private readonly dateAdder = viewChild<ElementRef<HTMLElement>>('dateAdder');
  private readonly choices = viewChildren<ElementRef<HTMLElement>>('choice');
  private readonly choiceAdder = viewChild<ElementRef<HTMLElement>>('choiceAdder');
  private readonly cursorTo = cursor();

  /** Opens the chapter named by the address, and stops saving once the page is closed. */
  constructor() {
    effect(() => {
      this.id();
      this.chapterId();
      untracked(() => void this.load());
    });
    const found = inject(FoundPlace);
    // The clues are beside the text only when no portrait is open.
    effect(() => {
      if (found.wanted()?.startsWith('clue:')) this.known.set(null);
    });
    inject(DestroyRef).onDestroy(() => this.save()?.close());
  }

  /** Reads the campaign and opens the chapter. */
  protected async load(): Promise<void> {
    await this.campaign.load(() => this.api.campaign(this.id()));
    if (this.campaign.problem()) return;
    this.save()?.close();
    const chapter = this.campaign.value()?.chapters.find(({ id }) => id === this.chapterId());
    this.save.set(chapter ? new ChapterSave(this.api, chapter) : null);
    if (!chapter) this.campaign.problem.set('notFound');
  }

  /** Lets the reader leave once the chapter is saved. */
  async canLeave(): Promise<boolean> {
    const save = this.save();
    return !save || canLeave([save], this.t().leaveUnsaved);
  }

  /** Changes a part of the chapter. */
  protected change(part: Partial<Chapter>): void {
    this.save()?.change(part);
  }

  /** Adds someone who was just created to the campaign. */
  protected addCreature(creature: Creature): void {
    this.campaign.value.update(
      (campaign) => campaign && { ...campaign, creatures: [...campaign.creatures, creature] },
    );
  }

  /** Shows something of the whole campaign as it was just saved. */
  protected update(part: Partial<Campaign>): void {
    this.campaign.value.update((campaign) => campaign && { ...campaign, ...part });
  }

  /** Shows a note that was just kept. */
  protected keepNote(note: Noted): void {
    this.campaign.value.update((campaign) => campaign && withNote(campaign, note));
  }

  /** Shows the clues and the pictures of a chapter as they were just saved. */
  protected hang(extras: Extras): void {
    this.campaign.value.update((campaign) => campaign && withExtras(campaign, extras));
  }

  /** Takes someone out of the chapter; the sheet stays in the campaign. */
  protected takeOut(id: string): void {
    this.change({ creatureIds: this.chapter()!.creatureIds.filter((other) => other !== id) });
    this.known.set(null);
  }

  /** Changes a part of one passage. */
  protected setPassage(at: number, part: Partial<Passage>): void {
    this.change({ passages: replaced(this.chapter()!.passages, at, part) });
  }

  /** Adds an empty passage at the end. */
  protected addPassage(): void {
    this.change({ passages: [...this.chapter()!.passages, EMPTY_PASSAGE] });
    this.cursorTo(() => this.titles().at(-1));
  }

  /** Puts a passage one place higher or lower. */
  protected movePassage(at: number, step: -1 | 1): void {
    const passages = [...this.chapter()!.passages];
    const [moved] = passages.splice(at, 1);
    passages.splice(at + step, 0, moved!);
    this.change({ passages });
  }

  /** Removes a passage, after asking if something is written in it. */
  protected removePassage(at: number): void {
    const { title, text } = this.chapter()!.passages[at]!;
    if ((title || text) && !window.confirm(this.t().tale.confirmPassage)) return;
    this.change({ passages: this.chapter()!.passages.filter((_, index) => index !== at) });
    this.cursorTo(this.passageAdder);
  }

  /** Changes one of the dates; an emptied one goes away. */
  protected setDate(at: number, event: Event): void {
    const date = (event.target as HTMLInputElement).value;
    if (date && date < FIRST_DAY) return;
    const dates = [...this.chapter()!.dates];
    const isSame = !!date && at < dates.length;
    if (date) dates[at] = date;
    else dates.splice(at, 1);
    this.change({ dates });
    this.moreDates.set(false);
    // The field that was filled or emptied has just gone away.
    if (!isSame) this.cursorTo(() => this.dateAdder() ?? this.newDate());
  }

  /** True while an empty date waits to be filled. */
  protected readonly moreDates = signal(false);

  /** Opens the field of another date. */
  protected addDate(): void {
    this.moreDates.set(true);
    this.cursorTo(this.newDate);
  }

  /** Changes a part of one choice. */
  protected setChoice(at: number, part: Partial<Choice>): void {
    this.change({ choices: replaced(this.chapter()!.choices, at, part) });
  }

  /** Adds a choice that leads nowhere yet. */
  protected addChoice(): void {
    const choices = [...this.chapter()!.choices, { text: '', to: null, taken: false }];
    this.change({ choices, ending: false });
    this.cursorTo(() => this.choices().at(-1));
  }

  /** Removes a choice; the chapter it led to stays in the story. */
  protected removeChoice(at: number): void {
    this.change({ choices: this.chapter()!.choices.filter((_, index) => index !== at) });
    this.cursorTo(this.choiceAdder);
  }

  /** Remembers what the players chose. */
  protected take(at: number): void {
    this.change({ choices: takeChoice(this.chapter()!.choices, at) });
  }

  /** Leads a choice to a chapter, that is created if it does not exist yet. */
  protected async lead(at: number, event: Event): Promise<void> {
    const field = event.target as HTMLSelectElement;
    const to = field.value;
    if (to !== NEW) return this.setChoice(at, { to: to || null });
    const before = this.chapter()!.choices[at]!.to;
    const id = crypto.randomUUID();
    const name = this.t().tale.chapter(this.chapters().length + 1);
    this.failed.set(false);
    try {
      await this.api.addChapters(this.id(), [{ ...EMPTY_CHAPTER, id, name }]);
      this.campaign.value.update(
        (campaign) =>
          campaign && {
            ...campaign,
            chapters: [...campaign.chapters, justAdded({ ...EMPTY_CHAPTER, id, name })],
          },
      );
      this.setChoice(at, { to: id });
    } catch {
      field.value = before ?? '';
      this.failed.set(true);
    }
  }

  /** Makes this chapter come after another one. */
  protected async follow(event: Event): Promise<void> {
    const field = event.target as HTMLSelectElement;
    const from = this.chapters().find(({ id }) => id === field.value);
    if (!from) return;
    this.failed.set(false);
    try {
      const linked = leadTo(from, null, this.chapterId());
      const { version } = await this.api.saveChapter(from.id, from.version, linked);
      this.campaign.value.update(
        (campaign) =>
          campaign && {
            ...campaign,
            chapters: campaign.chapters.map((other) =>
              other.id === from.id ? { ...linked, version } : other,
            ),
          },
      );
    } catch {
      field.value = '';
      this.failed.set(true);
    }
  }

  /** Puts the chapter in the trash. */
  protected async remove(): Promise<void> {
    if (!window.confirm(this.t().tale.confirmRemove) || !(await this.canLeave())) return;
    await this.api.throwAway('chapters', this.chapterId());
    await this.router.navigate(['/campaigns', this.id(), 'story']);
  }
}

/** Changes a part of one item of a list. */
function replaced<T>(list: readonly T[], at: number, part: Partial<T>): T[] {
  return list.map((item, index) => (index === at ? { ...item, ...part } : item));
}
