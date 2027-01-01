import {
  Component,
  DestroyRef,
  ElementRef,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
  viewChild,
} from '@angular/core';

import { type Cell, isInside, thingAt } from '@rules/board';
import { darkCells, isExplored, isNoticed } from '@rules/fog';
import { type Frame, type Scene, frameOf, healthOf, pawnOf, zoneOf } from '@rules/fight';
import { type Pawn, isOut, markAt, pawnAt } from '@rules/map-state';
import { distance } from '@rules/moves';
import { playersView, sharedPart } from '@rules/players-view';
import { canLeave } from '../../core/autosave';
import { DEMO } from '../../core/demo';
import { Language } from '../../core/language';
import { Notes } from '../../core/notes';
import { nameTab } from '../../core/tab-title';
import { BoardView } from '../../shared/board-view';
import { cellAt, pointAt } from '../../shared/cell-at';
import { cursor } from '../../shared/cursor';
import { Problem } from '../../shared/problem';
import { SaveStatusLine } from '../../shared/save-status';
import { Sweep } from '../../shared/sweep';
import { tokensOf } from '../../shared/tokens';
import { FightNotes, FightStore } from './fight-store';
import { Finish } from './finish';
import { Master } from './master';
import { OnHold } from './on-hold';
import { PlayersPanel } from './players-panel';
import { seenPlaces, seenSigns, seenTokens } from './seen';
import { Setup } from './setup';
import { type Place, Turns } from './turns';

const ARROWS: Record<string, Cell> = {
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
  ArrowUp: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
};

/** Tells whether the reader is writing in a field. */
function isWriting({ target }: Event): boolean {
  return (
    target instanceof HTMLInputElement ||
    target instanceof HTMLTextAreaElement ||
    target instanceof HTMLSelectElement
  );
}

/**
 * The page where a map is played, on one computer turned towards the players: they explore it without turns, then fight
 * turn by turn, as often as the game master wants. A fight opens on what the players may see; the game master switches to
 * their own view with a button or a key, and the red frame then says that secrets are on screen.
 */
@Component({
  selector: 'app-fight-page',
  imports: [BoardView, Finish, Master, OnHold, PlayersPanel, Problem, SaveStatusLine, Setup, Turns],
  providers: [FightStore, { provide: Notes, useClass: FightNotes }],
  templateUrl: './fight.html',
  styleUrl: './fight.scss',
  host: {
    '[attr.data-world]': 'store.campaign.value()?.world',
    '[class.secret]': "stage() !== 'play' || view() === 'master'",
    '(window:keydown)': 'shortcut($event)',
  },
})
export class FightPage {
  readonly id = input.required<string>();
  readonly mapId = input.required<string>();
  /** The pawn whose sheet the reader comes back from. */
  readonly pawn = input<string>();
  protected readonly t = inject(Language).texts;
  protected readonly store = inject(FightStore);
  protected readonly view = signal<'players' | 'master'>('players');
  private readonly demo = inject(DEMO);
  /** The end of the fight, from the question to the safety copy. */
  protected readonly ending = signal(false);
  /** The players are rolling their dice: the turns are about to begin. */
  protected readonly starting = signal(false);
  protected readonly stage = computed(() => {
    if (!this.store.map()) return null;
    if (this.ending()) return 'end';
    return this.starting() && this.store.isExploring() ? 'setup' : 'play';
  });
  /** The picture the map is drawn on, if any. */
  private readonly picture = computed(() => this.store.map()?.picture ?? null);
  /** What the players may know, worked out here with the very rule the server follows for their own window. */
  protected readonly seen = computed(() =>
    playersView(
      this.store.scene(),
      this.store.creatures(),
      this.store.campaign.value()?.world ?? 'medieval',
      this.picture(),
    ),
  );
  /** The first cell on screen counts as this one: the players only have the part of the map that they know. */
  private readonly corner = computed((): Cell =>
    this.view() === 'players' ? sharedPart(this.store.scene()) : { x: 0, y: 0 },
  );
  /** Everything to draw on the map, for the view that is open. */
  protected readonly board = computed(() => {
    if (this.view() === 'players') {
      const seen = this.seen();
      return {
        map: seen,
        dark: [],
        tokens: seenTokens(seen, this.t()),
        signs: seenSigns(seen),
        zone: seen.zone,
        area: seen.area,
        aim: null,
        frame: seen.frame,
        active: seen.fight?.active ?? null,
        places: seenPlaces(seen),
      };
    }
    const scene = this.store.scene();
    const creatures = this.store.creatures();
    const tokens = tokensOf(scene.pawns, creatures, (pawn) => this.pointsOf(pawn));
    const zone = zoneOf(scene, creatures);
    const places = (scene.fight?.order ?? []).flatMap(({ pawnId }): Place[] => {
      const token = tokens.find(({ id, out }) => id === pawnId && !out);
      return token ? [token] : [];
    });
    const isAiming = !!this.store.aim();
    return {
      map: { ...scene, picture: this.picture() },
      dark: darkCells(scene),
      tokens,
      signs: scene.marks,
      // One thing at a time: the cells in gold leave the map to the area, and to what is being uncovered.
      zone: isAiming || this.isSweeping() || this.store.hasArea() ? [] : zone,
      area: isAiming ? this.store.aimed() : (scene.fight?.area ?? []),
      aim: this.store.laid(),
      frame: this.frame(scene, zone),
      active: scene.fight?.active ?? null,
      places,
    };
  });
  /** The game master is aiming an area: the pointer and the keys move it, and nothing else. */
  protected readonly isAiming = computed(() => this.view() === 'master' && !!this.store.aim());
  /** The game master is uncovering the map, or hiding it again: the pointer draws a rectangle. */
  protected readonly isSweeping = computed(
    () => this.view() === 'master' && this.store.panel() === 'fog',
  );
  protected readonly sweep = new Sweep();
  private readonly map = viewChild<ElementRef<HTMLElement>>('map');
  private readonly cursorTo = cursor();
  protected readonly selected = computed(() => this.store.chosen().map(({ id }) => id));
  /** The cell aimed at with the pointer or the arrow keys. */
  protected readonly target = signal<Cell | null>(null);
  /** The same cell, where it is on screen. */
  protected readonly aimedAt = computed(() => {
    const cell = this.target();
    return cell && !this.isAiming() ? this.onScreen(cell) : null;
  });
  private readonly grabbed = signal<{ pawnId: string; by: Cell } | null>(null);
  private pressed: Cell | null = null;
  /** The pointer went down while aiming: the area is placed where it comes up. */
  private isThrowing = false;
  /** How far the cell aimed at is, from the pawn being moved or the one whose turn it is; nobody counts while exploring. */
  protected readonly tip = computed(() => {
    if (this.store.isExploring()) return '';
    const cell = this.target();
    const from = pawnOf(this.store.scene(), this.grabbed()?.pawnId ?? this.board().active);
    if (!cell || !from || this.isSweeping()) return '';
    // A large creature is reached at its closest cell.
    const cells = distance(from, this.pawnAt(cell) ?? cell);
    return cells ? this.t().fight.length(cells) : '';
  });
  /** Says aloud what the arrow keys reach. */
  protected readonly spoken = computed(() => {
    const aim = this.store.aim();
    if (aim && this.isAiming()) {
      const { inside, nobodyInside } = this.t().fight;
      const names = this.store.touched().map((pawn) => this.store.nameOf(pawn));
      return [inside[aim.shape], ...(names.length ? names : [nobodyInside])].join(', ');
    }
    const cell = this.target();
    if (!cell) return '';
    const names = this.t().scenery.elements;
    const { x, y } = this.onScreen(cell);
    const thing = thingAt(this.board().map, { x, y });
    const pawn = this.pawnAt(cell);
    const mark = this.view() === 'master' && markAt(this.store.scene(), cell);
    return [
      `${x + 1}, ${y + 1}`,
      this.tip(),
      thing && names[thing],
      pawn && this.store.nameOf(pawn),
      mark && this.t().fight.marks[mark.kind],
      !isExplored(this.store.scene(), cell) && this.t().explore.dark,
    ]
      .filter(Boolean)
      .join(', ');
  });

  /** Reads the fight when the address names one, and stops saving once the page is closed. */
  constructor() {
    effect(() => {
      this.id();
      this.mapId();
      untracked(() => void this.load());
    });
    // Whoever starts to aim or to uncover goes on at once with the arrow keys.
    effect(() => {
      if (this.isAiming() || this.isSweeping())
        untracked(() => this.map()?.nativeElement.focus({ preventScroll: true }));
    });
    inject(DestroyRef).onDestroy(() => this.store.save.close());
    nameTab(() => {
      const { exploring, fight } = this.t().pages.tabs;
      return this.store.isExploring() ? exploring : fight;
    }, this.store.campaign.value);
  }

  /** Reads the map; the game master who comes back from a sheet finds their own view again. */
  protected async load(): Promise<void> {
    const isAgain = this.store.mapId() === this.mapId();
    await this.store.load(this.id(), this.mapId());
    // While exploring, only the game master has something to do. Reading again never shows secrets by itself.
    if (this.store.isExploring() && !isAgain) this.view.set('master');
    // The tips of the demo are for the game master.
    if (this.demo?.tips(this.mapId())) this.view.set('master');
    const pawnId = this.pawn();
    if (!pawnId || !pawnOf(this.store.scene(), pawnId)) return;
    this.view.set('master');
    this.store.choose(pawnId, false);
  }

  /** Lets the reader leave once everything is saved, or if they accept to lose the last changes. */
  canLeave(): Promise<boolean> {
    return canLeave([this.store.save], this.t().leaveUnsaved);
  }

  /** Asks for the dice of the players, or goes back to the exploration. */
  protected prepare(isStarting: boolean): void {
    this.store.clear();
    this.starting.set(isStarting);
    if (!isStarting) this.cursorTo(() => this.map());
  }

  /** Begins the turns in front of the players. */
  protected begin(): void {
    this.starting.set(false);
    this.show('players');
    this.cursorTo(() => this.map());
  }

  /** Comes back from the end of the fight: to its turns, or to the exploration when it is over. */
  protected leaveEnd(): void {
    this.ending.set(false);
    this.show('master');
    this.cursorTo(() => this.map());
  }

  /** Opens one of the two views. */
  protected show(view: 'players' | 'master'): void {
    this.view.set(view);
    this.release();
  }

  /** Switches the view with V, undoes with Ctrl+Z or Cmd+Z, and lets go with Escape. */
  protected shortcut(event: KeyboardEvent): void {
    if (this.stage() !== 'play' || isWriting(event)) return;
    const isCommand = event.ctrlKey || event.metaKey;
    if (event.key === 'Escape') this.store.clear();
    else if (event.key.toLowerCase() === 'v' && !isCommand && !event.altKey)
      this.show(this.view() === 'master' ? 'players' : 'master');
    else if (event.key === 'z' && isCommand && !event.shiftKey) this.store.undo();
    else return;
    event.preventDefault();
  }

  /** Grabs what is under the pointer. */
  protected press(event: PointerEvent): void {
    if (event.button !== 0) return;
    if (this.isAiming()) {
      (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
      this.isThrowing = true;
      return this.store.aimAt(this.pointOf(event));
    }
    const cell = this.cellOf(event);
    if (!this.isOnScreen(cell)) return this.isSweeping() ? undefined : this.store.clear();
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
    this.pressed = cell;
    this.target.set(cell);
    if (this.isSweeping()) return this.sweep.start(cell);
    const pawn = this.pawnAt(cell);
    this.grabbed.set(
      pawn ? { pawnId: pawn.id, by: { x: cell.x - pawn.x, y: cell.y - pawn.y } } : null,
    );
  }

  /** Follows the pointer. */
  protected follow(event: PointerEvent): void {
    if (this.isAiming()) {
      this.target.set(null);
      return this.store.aimAt(this.pointOf(event));
    }
    const cell = this.cellOf(event);
    const before = this.target();
    if (this.pressed) this.sweep.reach(cell, this.store.scene());
    if (cell.x === before?.x && cell.y === before.y) return;
    this.target.set(this.isOnScreen(cell) ? cell : null);
  }

  /** Drops the pawn or the area where the pointer is, or takes this for a click when it did not move. */
  protected drop(event: PointerEvent): void {
    if (this.isThrowing) {
      this.release();
      return this.store.place();
    }
    if (this.pressed && this.sweep.isOn()) {
      this.store.uncover(this.sweep.end());
      return this.release();
    }
    const cell = this.cellOf(event);
    const from = this.pressed;
    const grabbed = this.grabbed();
    this.release();
    if (!from) return;
    if (cell.x === from.x && cell.y === from.y) return this.click(cell, event.shiftKey);
    if (grabbed)
      this.store.move(grabbed.pawnId, { x: cell.x - grabbed.by.x, y: cell.y - grabbed.by.y });
  }

  /** Forgets an action that the browser interrupted. */
  protected release(): void {
    this.grabbed.set(null);
    this.pressed = null;
    this.isThrowing = false;
    this.sweep.drop();
  }

  /** Lets the arrow keys and Enter do what the pointer does. */
  protected type(event: KeyboardEvent): void {
    const step = ARROWS[event.key];
    if (this.isAiming()) {
      if (step) this.store.moveAim(step);
      else if (event.key === 'Enter' || event.key === ' ') this.store.place();
      else return;
      return event.preventDefault();
    }
    const { frame } = this.board();
    const cell = this.target() ?? this.onMap(frame);
    if (step) {
      const next = this.target() ? { x: cell.x + step.x, y: cell.y + step.y } : cell;
      if (!this.isOnScreen(next)) return event.preventDefault();
      if (!event.shiftKey) this.sweep.drop();
      else if (this.isSweeping()) {
        if (!this.sweep.isOn()) this.sweep.start(cell);
        this.sweep.reach(next, this.store.scene());
      }
      this.target.set(next);
    } else if (this.isSweeping() && (event.key === 'Enter' || event.key === ' ')) {
      if (!this.sweep.isOn()) this.sweep.start(cell);
      this.store.uncover(this.sweep.end());
    } else if (event.key === 'Enter' && event.shiftKey) {
      const pawn = this.store.chosen()[0];
      if (pawn && this.view() === 'master') this.store.move(pawn.id, cell);
      else this.store.moveActive(cell);
    } else if (event.key === 'Enter' || event.key === ' ') this.click(cell, false);
    else return;
    event.preventDefault();
  }

  /**
   * Chooses what is on a cell for the game master. In front of the players a click opens nothing: it only moves the
   * active pawn, to a cell in gold.
   */
  private click(cell: Cell, together: boolean): void {
    if (this.view() === 'master') this.store.pick(cell, together || this.store.several());
    else {
      const { x, y } = this.onScreen(cell);
      if (this.seen().zone.some((one) => one.x === x && one.y === y)) this.store.moveActive(cell);
    }
  }

  /** Chooses the part of the map that the game master sees: while exploring, the closer one is around the group. */
  private frame(scene: Scene, zone: readonly Cell[]): Frame {
    const pawns = this.store.isExploring()
      ? scene.pawns.filter(({ creatureId }) => this.store.isHero(creatureId))
      : scene.pawns;
    return frameOf({ ...scene, pawns }, zone, this.store.isWhole());
  }

  /** Tells where a cell of the map is on screen. */
  private onScreen({ x, y }: Cell): Cell {
    return { x: x - this.corner().x, y: y - this.corner().y };
  }

  /** Tells which cell of the map is somewhere on screen. */
  private onMap({ x, y }: Cell): Cell {
    return { x: x + this.corner().x, y: y + this.corner().y };
  }

  /** Tells whether this view shows a cell, dark or not. */
  private isOnScreen(cell: Cell): boolean {
    return isInside(this.board().map, this.onScreen(cell));
  }

  /** Finds the pawn that this view shows on a cell. */
  private pawnAt(cell: Cell): Pawn | undefined {
    const scene = this.store.scene();
    if (this.view() === 'master') return pawnAt(scene, cell);
    return pawnAt({ ...scene, pawns: scene.pawns.filter((pawn) => isNoticed(scene, pawn)) }, cell);
  }

  /** Writes the hit points of a pawn, for the game master. */
  private pointsOf(pawn: Pawn): string {
    if (isOut(pawn)) return '';
    const isOther = this.store.creatureOf(pawn)?.side === 'other';
    if (isOther && pawn.hp === null) return '';
    const { hp } = healthOf(this.store.scene(), this.store.creatures(), pawn);
    return hp === null ? '' : this.t().fight.hp(hp);
  }

  /** Finds the very point under the pointer. */
  private pointOf(event: PointerEvent): Cell {
    const box = (event.currentTarget as HTMLElement).getBoundingClientRect();
    return pointAt(box, this.board().frame, event);
  }

  /** Finds the cell under the pointer. */
  private cellOf(event: PointerEvent): Cell {
    const box = (event.currentTarget as HTMLElement).getBoundingClientRect();
    return this.onMap(cellAt(box, this.board().frame, event));
  }
}
