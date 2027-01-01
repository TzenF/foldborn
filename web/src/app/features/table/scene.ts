import {
  Component,
  DestroyRef,
  ElementRef,
  computed,
  effect,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { type Cell, heightOf, widthOf } from '@rules/board';
import type { Frame } from '@rules/fight';
import type { PlayersView } from '@rules/players-view';
import { Language } from '../../core/language';
import { BoardView } from '../../shared/board-view';
import { PlayersPanel } from '../fight/players-panel';
import { seenPlaces, seenSigns, seenTokens } from '../fight/seen';
import { Turns } from '../fight/turns';
import { type Size, closeUp, middleOf, middleOfGroup, pinched } from './close-up';

/**
 * What the players see, on any screen: the order of the turns, the map, and the one who plays, or the whole group while
 * nobody has a turn. On their own device they can look at the map more closely, which changes nothing for anyone else.
 */
@Component({
  selector: 'app-scene',
  imports: [BoardView, PlayersPanel, Turns],
  template: `
    @let seen = view();
    @if (seen.fight; as fight) {
      <app-turns [round]="fight.round" [places]="places()" [active]="fight.active" />
    }
    <main
      #map
      data-testid="map"
      [class.free]="free()"
      (pointerdown)="touch($event)"
      (pointermove)="move($event)"
      (pointerup)="lift($event)"
      (pointercancel)="lift($event)"
      (wheel)="turn($event)"
    >
      <app-board-view
        data-testid="board"
        [board]="seen"
        [tokens]="tokens()"
        [signs]="signs()"
        [frame]="shown()"
        [zone]="seen.zone"
        [area]="seen.area"
        [active]="seen.fight?.active ?? null"
      />
      @if (free() && (chosen() || isClose())) {
        <button
          type="button"
          class="button"
          data-testid="whole"
          (pointerdown)="$event.stopPropagation()"
          (click)="toggle()"
        >
          @if (!chosen()) {
            {{ t().table.wholeMap }}
          } @else {
            {{ seen.fight ? t().table.backToTurn : t().table.backToGroup }}
          }
        </button>
      }
    </main>
    <app-players-panel #panel [view]="seen" />
  `,
  styleUrl: './scene.scss',
})
export class Scene {
  readonly view = input.required<PlayersView>();
  /** The reader can enlarge the map: it is their own screen. */
  readonly free = input(false);
  protected readonly t = inject(Language).texts;
  protected readonly tokens = computed(() => seenTokens(this.view(), this.t()));
  protected readonly signs = computed(() => seenSigns(this.view()));
  protected readonly places = computed(() => seenPlaces(this.view()));
  /** What the reader chose to look at, until the next turn or until the fight begins or ends. */
  protected readonly chosen = signal<Frame | null>(null);
  private readonly map = viewChild.required<ElementRef<HTMLElement>>('map');
  private readonly panel = viewChild.required('panel', { read: ElementRef<HTMLElement> });
  private readonly screen = signal<Size>({ width: 0, height: 0 });
  private readonly board = computed<Size>(() => ({
    width: widthOf(this.view()),
    height: heightOf(this.view()),
  }));
  private readonly extent = computed(() => `${this.board().width},${this.board().height}`);
  private readonly active = computed(() => this.view().fight?.active ?? null);
  private readonly followed = computed(() => {
    const { frame, pawns } = this.view();
    if (!this.free()) return frame;
    const pawn = pawns.find(({ id }) => id === this.active());
    const group = this.view().fight ? [] : pawns.filter(({ side }) => side === 'hero');
    const middle = pawn ? middleOf(pawn) : middleOfGroup(group, this.screen());
    return closeUp(frame, this.screen(), middle);
  });
  protected readonly isClose = computed(() => this.followed() !== this.view().frame);
  protected readonly shown = computed(() => this.chosen() ?? this.followed());
  /** The fingers on the map. */
  private readonly fingers = new Map<number, Cell>();

  /** Measures the map, and comes back to the one who plays at each turn. */
  constructor() {
    effect((onCleanup) => {
      const element = this.map().nativeElement;
      if (!this.free() || !('ResizeObserver' in globalThis)) return;
      const observer = new ResizeObserver(() =>
        this.screen.set({ width: element.clientWidth, height: element.clientHeight }),
      );
      observer.observe(element);
      onCleanup(() => observer.disconnect());
    });
    effect(() => {
      this.active();
      this.chosen.set(null);
      this.panel().nativeElement.scrollTop = 0; // someone may have scrolled through the equipment
    });
    // What was looked at is counted from a corner of the map, which moves when they discover more of it.
    effect(() => {
      this.extent();
      this.chosen.set(null);
    });
    inject(DestroyRef).onDestroy(() => this.fingers.clear());
  }

  /** Shows the whole map, or comes back to the one who plays or to the group. */
  protected toggle(): void {
    this.chosen.update((chosen) => (chosen ? null : { x: 0, y: 0, ...this.board() }));
  }

  /** Follows one more finger. */
  protected touch(event: PointerEvent): void {
    if (!this.free()) return;
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
    this.fingers.set(event.pointerId, this.placeOf(event));
  }

  /** Moves the map with one finger, and enlarges it with two. */
  protected move(event: PointerEvent): void {
    if (!this.fingers.has(event.pointerId)) return;
    const before = [...this.fingers.values()];
    this.fingers.set(event.pointerId, this.placeOf(event));
    const after = [...this.fingers.values()];
    const gap = gapOf(before);
    this.look(between(before), between(after), gap ? gapOf(after) / gap : 1);
  }

  /** Lets go of a finger. */
  protected lift(event: PointerEvent): void {
    this.fingers.delete(event.pointerId);
  }

  /** Enlarges the map with the wheel of a mouse. */
  protected turn(event: WheelEvent): void {
    if (!this.free()) return;
    event.preventDefault();
    const place = this.placeOf(event);
    this.look(place, place, Math.exp(-event.deltaY / 400));
  }

  /** Changes what is shown, so that a point of the map goes from one place of the screen to another. */
  private look(from: Cell, to: Cell, scale: number): void {
    const screen = this.screen();
    if (!screen.width || (from.x === to.x && from.y === to.y && scale === 1)) return;
    this.chosen.set(pinched(this.shown(), screen, this.board(), from, to, scale));
  }

  /** Finds a place on the map, in pixels. */
  private placeOf({ clientX, clientY }: MouseEvent): Cell {
    const { left, top } = this.map().nativeElement.getBoundingClientRect();
    return { x: clientX - left, y: clientY - top };
  }
}

/** Finds the middle of one or two fingers. */
function between([one, two = one]: readonly Cell[]): Cell {
  return { x: (one!.x + two!.x) / 2, y: (one!.y + two!.y) / 2 };
}

/** Measures how far two fingers are from each other. */
function gapOf([one, two = one]: readonly Cell[]): number {
  return Math.hypot(one!.x - two!.x, one!.y - two!.y);
}
