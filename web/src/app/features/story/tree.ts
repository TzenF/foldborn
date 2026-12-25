import {
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import type { Campaign } from '@rules/campaign';
import { type Chapter, dateOf, nextChapter } from '@rules/story';
import { Language, today } from '../../core/language';
import { COMFORTABLE, COMPACT, type Card, die, drawingOf } from './layout';
import { stateOf } from './state';

/** The story as a decision tree: chapters, what the players decide, and where each choice leads. */
@Component({
  selector: 'app-story-tree',
  imports: [RouterLink],
  templateUrl: './tree.html',
  styleUrl: './tree.scss',
  host: { '[class.compact]': 'drawing().compact' },
})
export class StoryTree {
  readonly campaign = input.required<Campaign>();
  /** True when the reader asked for full size, even if it overflows. */
  readonly large = input(false);
  /** The chapter whose decision is being written. */
  readonly selected = input<string | null>(null);
  /** The chapters that will exist once the decision is saved. */
  readonly fresh = input<ReadonlySet<string>>(new Set());
  /** Asks to write the decision of a chapter, with one more choice if asked. */
  readonly decided = output<{ from: Chapter; more: boolean }>();
  /** Asks for the chapter that a choice leads to. */
  readonly continued = output<{ from: Chapter; choice: number | null }>();
  private readonly language = inject(Language);
  protected readonly t = this.language.texts;
  private readonly place = signal({ width: 0, height: 0 });
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  readonly drawing = computed(() =>
    drawingOf(this.campaign().chapters, this.place(), this.large(), this.t().tale.ask),
  );
  /** True when the whole story is shown with small cards. */
  readonly compact = signal(false);
  protected readonly dice = computed(() => {
    const { compact, cards } = this.drawing();
    const { turn: height } = compact ? COMPACT : COMFORTABLE;
    return cards
      .filter(({ turn }) => turn === 'decision' || (turn !== 'none' && !compact))
      .map(({ key, turn, x, turnY, turnWidth, chapter, aside }) => ({
        key,
        d: die(x, turnY, turnWidth, height),
        kind: turn === 'decision' ? 'decision' : 'ghost',
        aside,
        taken: !aside && chapter.choices.some((choice) => choice.taken),
      }));
  });
  /** The empty fork drawn under a lone chapter, to show what a decision will look like. */
  protected readonly hint = computed(() => {
    const [only, ...others] = this.drawing().cards;
    if (!only || others.length || only.turn !== 'add' || this.drawing().compact) return null;
    const y = only.turnY + COMFORTABLE.turn;
    const side = Math.min(260, this.drawing().width / 3);
    return [-side, 0, side].map((shift) => ({
      d: `M${only.x} ${y}C${only.x} ${y + 60} ${only.x + shift} ${y + 40} ${only.x + shift} ${y + 100}`,
      x: only.x + shift - side * 0.38,
      y: y + 100,
      width: side * 0.76,
    }));
  });
  protected readonly next = computed(() => nextChapter(this.campaign().chapters, today()));

  /** Draws again when the place changes, and keeps the decision being written in sight. */
  constructor() {
    /** Reads the place that is left for the tree. */
    const measure = () => {
      const { clientWidth, clientHeight } = this.canvasHost();
      const style = getComputedStyle(this.canvasHost());
      const sides = parseFloat(style.paddingLeft) + parseFloat(style.paddingRight) || 0;
      const ends = parseFloat(style.paddingTop) + parseFloat(style.paddingBottom) || 0;
      // Without any screen, as in the tests, the tree takes an ordinary one.
      this.place.set({
        width: (clientWidth || 1200) - sides,
        height: (clientHeight || 700) - ends,
      });
    };
    const destroyed = inject(DestroyRef);
    afterNextRender(() => {
      measure();
      if (typeof ResizeObserver === 'undefined') return;
      const watcher = new ResizeObserver(measure);
      watcher.observe(this.canvasHost());
      destroyed.onDestroy(() => watcher.disconnect());
    });
    effect(() => this.compact.set(this.drawing().compact));
    effect(() => {
      const selected = this.selected();
      this.place();
      if (selected) untracked(() => setTimeout(() => this.show(selected)));
    });
  }

  /** Puts the reader back on the decision of a chapter. */
  focus(id: string): void {
    this.host.querySelector<HTMLElement>(`[data-turn="${id}"]`)?.focus();
  }

  /** Says where a chapter stands. */
  protected stateOf({ chapter, choice, aside }: Card): string {
    const { tale } = this.t();
    if (choice !== null) return tale.unwritten;
    if (this.fresh().has(chapter.id)) return tale.fresh;
    if (aside) return tale.aside;
    if (chapter.ending && !dateOf(chapter, today())) return tale.end;
    return stateOf(chapter, this.next(), this.language);
  }

  /** Tells whether the players went through a chapter. */
  protected isTaken({ chapter, choice, aside }: Card): boolean {
    return choice === null && !aside && chapter.choices.some(({ taken }) => taken);
  }

  /** Finds the part of the page that scrolls. */
  private canvasHost(): HTMLElement {
    return this.host.querySelector<HTMLElement>('.view')!;
  }

  /** Scrolls to a decision, if it is out of sight. */
  private show(id: string): void {
    this.host
      .querySelector(`[data-turn="${id}"]`)
      ?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
  }
}
