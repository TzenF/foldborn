import {
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  input,
  linkedSignal,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import {
  type Brush,
  type Cell,
  MAX_SIDE,
  MIN_SIDE,
  groundAt,
  heightOf,
  isInside,
  isSide,
  line,
  thingAt,
  widthOf,
} from '@rules/board';
import {
  type Campaign,
  type Creature,
  MAX_NAME,
  type Side,
  creatureOf,
  nameOf,
} from '@rules/campaign';
import { effectOf, isGround } from '@rules/elements';
import { joinFight, rollInitiative } from '@rules/fight';
import {
  type MapState,
  type Mark,
  type Pawn,
  changePawn,
  markAt,
  movePawn,
  paintMap,
  pawnAt,
  placeGroup,
  placeParty,
  placePawn,
  putMark,
  removeMark,
  removePawn,
  resizeMap,
} from '@rules/map-state';
import { sizeOf } from '@rules/moves';
import { MAP_PLACES } from '@rules/places';
import { type Noted, withNote, withPerson } from '@rules/cast';
import { type Extras, withExtras } from '@rules/clues';
import { chapterOn, chaptersOn } from '@rules/story';
import { Api } from '../../core/api';
import { canLeave } from '../../core/autosave';
import { Language, today } from '../../core/language';
import { Loaded } from '../../core/loaded';
import { nameTab } from '../../core/tab-title';
import { BoardView } from '../../shared/board-view';
import { CreatureDialog } from '../../shared/creature-dialog';
import { CreatureToken } from '../../shared/creature-token';
import { ElementIcon } from '../../shared/drawing';
import { MarkForm } from '../../shared/mark-form';
import { Problem } from '../../shared/problem';
import { SaveStatusLine } from '../../shared/save-status';
import { Stepper } from '../../shared/stepper';
import { cellAt } from '../../shared/cell-at';
import { OnTable } from '../invite/on-table';
import { NoteLoot } from '../loot/note-loot';
import { type Added, Stranger } from '../names/stranger';
import { CampaignSearch } from '../search/campaign-search';
import { MapStore } from './map-store';
import { MapTale, type TalePart } from './map-tale';
import { Palette } from './palette';

type Tool =
  | { readonly kind: 'move' }
  | { readonly kind: 'draw'; readonly brush: Brush }
  | { readonly kind: 'place'; readonly creatureId: string }
  | { readonly kind: 'party' }
  | { readonly kind: 'mark' };

/** What the panel shows. */
type Tab = 'scenery' | 'pawns' | 'map';

const MOVE: Tool = { kind: 'move' };
/** How many creatures one click can place. */
const MAX_GROUP = 20;
const ARROWS: Record<string, Cell> = {
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
  ArrowUp: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
};

/** The page where a map is drawn and its pawns are placed, with the mouse, a finger or the keyboard. */
@Component({
  selector: 'app-map-editor',
  imports: [
    NgTemplateOutlet,
    RouterLink,
    BoardView,
    CampaignSearch,
    CreatureDialog,
    CreatureToken,
    ElementIcon,
    MapTale,
    MarkForm,
    NoteLoot,
    OnTable,
    Palette,
    Problem,
    SaveStatusLine,
    Stepper,
    Stranger,
  ],
  providers: [MapStore],
  templateUrl: './map-editor.html',
  styleUrl: './map-editor.scss',
  host: {
    '[attr.data-world]': 'campaign.value()?.world',
    '(window:keydown)': 'shortcut($event)',
  },
})
export class MapEditor {
  readonly id = input.required<string>();
  readonly mapId = input.required<string>();
  /** The pawn to select first, when coming back from its sheet. */
  readonly pawn = input<string>();
  /** The chapter the reader comes from: its text opens beside the map. */
  readonly chapter = input<string>();
  protected readonly t = inject(Language).texts;
  protected readonly store = inject(MapStore);
  protected readonly campaign = new Loaded<Campaign>();
  protected readonly map = computed(() =>
    this.campaign.value()?.maps.find(({ id }) => id === this.mapId()),
  );
  /** The chapters that happen on this map. */
  protected readonly tales = computed(() =>
    chaptersOn(this.mapId(), this.campaign.value()?.chapters ?? []),
  );
  /** The chapter being played here: whoever is met joins it. */
  protected readonly played = computed(
    () =>
      this.tales().find(({ id }) => id === this.chapter()) ??
      chapterOn(this.mapId(), this.campaign.value()?.chapters ?? [], today()),
  );
  protected readonly stranger = viewChild(Stranger);
  protected readonly search = viewChild(CampaignSearch);
  protected readonly reading = signal(false);
  /** What is read beside the map. */
  protected readonly part = signal<TalePart>('text');
  /** True when a chapter of this map has something to show to the players. */
  protected readonly canShow = computed(() => this.tales().some(({ handouts }) => handouts.length));
  /** The character to know better first, when coming back from its sheet. */
  readonly who = input<string>();
  /** The one whose portrait is open. */
  protected readonly known = linkedSignal<string | null>(() => this.who() ?? null);
  protected readonly creatures = computed(() => this.campaign.value()?.creatures ?? []);
  protected readonly heroes = computed(() =>
    this.creatures().filter(({ side }) => side === 'hero'),
  );
  protected readonly foes = computed(() => this.creatures().filter(({ side }) => side === 'foe'));
  /** Everyone who can stand on the map, by side. */
  protected readonly groups = computed(() => {
    const t = this.t();
    const others = this.creatures().filter(({ side }) => side === 'other');
    /** Prepares the list of one side. */
    const group = (side: Side, title: string, add: string, list: readonly Creature[]) => ({
      side,
      title,
      add,
      list,
    });
    return [
      group('hero', t.heroes, t.addHero, this.heroes()),
      group('foe', t.foes, t.addFoe, this.foes()),
      group('other', t.fight.others, t.fight.addOther, others),
    ];
  });
  protected readonly limits = {
    name: MAX_NAME,
    min: MIN_SIDE,
    max: MAX_SIDE,
    group: MAX_GROUP,
  };
  /** The players who are not on this map yet. */
  protected readonly absent = computed(() =>
    this.heroes().filter(({ id }) => !this.shown().pawns.some((pawn) => pawn.creatureId === id)),
  );
  /** How many enemies the next click places, and whether the players see them. */
  protected readonly count = signal(1);
  protected readonly hiding = signal(false);
  protected readonly nameOf = nameOf;
  protected readonly creatureOf = creatureOf;

  protected readonly tabs: readonly Tab[] = ['scenery', 'pawns', 'map'];
  protected readonly tab = signal<Tab>('scenery');
  protected readonly tool = signal<Tool>(MOVE);
  /** The element being drawn, if any. */
  protected readonly element = computed(() => {
    const tool = this.tool();
    return tool.kind === 'draw' && tool.brush !== 'nothing' ? tool.brush : null;
  });
  protected readonly isErasing = computed(() => {
    const tool = this.tool();
    return tool.kind === 'draw' && tool.brush === 'nothing';
  });
  /** The creature being placed, if any. */
  protected readonly placed = computed(() => {
    const tool = this.tool();
    return tool.kind === 'place' ? creatureOf(this.creatures(), tool.creatureId) : undefined;
  });
  protected readonly effectOf = effectOf;
  /** A stroke being drawn: shown at once, saved when the pointer is released. */
  private readonly draft = signal<MapState | null>(null);
  protected readonly shown = computed(() => this.draft() ?? this.store.state());
  protected readonly width = computed(() => widthOf(this.shown()));
  protected readonly height = computed(() => heightOf(this.shown()));
  protected readonly selectedId = signal<string | null>(null);
  protected readonly selected = computed(() =>
    this.shown().pawns.find(({ id }) => id === this.selectedId()),
  );
  protected readonly markId = signal<string | null>(null);
  /** The trap or the note being read. */
  protected readonly mark = computed(() =>
    this.shown().marks.find(({ id }) => id === this.markId()),
  );
  /** The cell aimed at with the pointer or the arrow keys. */
  protected readonly target = signal<Cell | null>(null);
  protected readonly notice = signal('');
  protected readonly hint = computed(() => {
    const creature = this.placed();
    if (creature && creature.side !== 'hero' && this.count() > 1)
      return this.t().fight.hintGroup(creature.name, this.count());
    if (creature) return this.t().hintPlace(creature.name);
    if (this.tool().kind === 'party') return this.t().fight.hintParty(this.absent().length);
    if (this.tool().kind === 'mark') return this.t().fight.hintMark;
    if (this.isErasing()) return this.t().hintDraw;
    const element = this.element();
    if (!element) return this.t().hintMove;
    return isGround(element) ? this.t().hintDraw : this.t().scenery.hintThing;
  });
  /** Says aloud what the arrow keys reach. */
  protected readonly spoken = computed(() => {
    const cell = this.target();
    if (!cell) return '';
    const pawn = pawnAt(this.shown(), cell);
    const names = this.t().scenery.elements;
    const ground = groundAt(this.shown(), cell);
    const thing = thingAt(this.shown(), cell);
    const mark = markAt(this.shown(), cell);
    const creature = pawn && creatureOf(this.creatures(), pawn.creatureId);
    return [
      `${cell.x + 1}, ${cell.y + 1}`,
      thing && names[thing],
      ground && names[ground],
      creature && nameOf(creature, pawn),
      pawn?.hidden && this.t().fight.hidden,
      mark && this.t().fight.marks[mark.kind],
    ]
      .filter(Boolean)
      .join(', ');
  });

  private readonly api = inject(Api);
  private readonly router = inject(Router);
  private last: Cell | null = null;
  /** Where the pointer grabbed the pawn or the mark, from its top left cell. */
  private grabbed: Cell | null = null;

  /** Reads the map when the address names one, and stops saving once the page is closed. */
  constructor() {
    effect(() => {
      this.id();
      this.mapId();
      untracked(() => void this.load());
    });
    inject(DestroyRef).onDestroy(() => this.store.save.close());
    nameTab(() => this.t().pages.tabs.map, this.campaign.value);
  }

  /** Reads the campaign and opens its map. */
  protected async load(): Promise<void> {
    await this.campaign.load(() => this.api.campaign(this.id()));
    const map = this.map();
    if (map) {
      this.store.open(map, (id) => this.sizeOf(id));
      this.reading.set(this.tales().some(({ id }) => id === this.chapter()));
      const pawn = map.pawns.find(({ id }) => id === this.pawn());
      this.selectedId.set(pawn?.id ?? null);
      if (pawn) this.tab.set('pawns');
    } else if (!this.campaign.problem()) this.campaign.problem.set('notFound');
  }

  /** Lets the reader leave once everything is saved, or if they accept to lose the last changes. */
  canLeave(): Promise<boolean> {
    return canLeave([this.store.save], this.t().leaveUnsaved);
  }

  /** Changes the name of the map; an empty one, or one that could not be saved, is given back. */
  protected async rename(event: Event): Promise<void> {
    const field = event.target as HTMLInputElement;
    const before = this.map()?.name ?? '';
    const wanted = field.value.trim();
    if (!wanted) {
      field.value = before;
      return;
    }
    try {
      const { name } = await this.api.renameMap(this.mapId(), wanted);
      this.campaign.value.update(
        (campaign) =>
          campaign && {
            ...campaign,
            maps: campaign.maps.map((map) => (map.id === this.mapId() ? { ...map, name } : map)),
          },
      );
      field.value = name;
    } catch {
      field.value = before;
      this.notice.set(this.t().failed);
    }
  }

  /** Puts the map in the trash, with its pawns. */
  protected async throwAway(): Promise<void> {
    if (!window.confirm(this.t().confirmMap) || !(await this.canLeave())) return;
    await this.api.throwAway('maps', this.mapId());
    await this.router.navigate(['/campaigns', this.id(), 'maps']);
  }

  /** Finds the address of the sheet of a creature. */
  protected sheetOf({ id, side }: Creature): string[] {
    return ['/campaigns', this.id(), side === 'hero' ? 'heroes' : 'foes', id];
  }

  /** Opens the text of the chapter, or closes it with the portrait it may show. */
  protected read(open: boolean): void {
    this.reading.set(open);
    this.known.set(null);
  }

  /** Opens what can be shown to the players. */
  protected prepareShow(): void {
    this.part.set('handouts');
    this.read(true);
  }

  /** Tells who a character is, beside the map. */
  protected meet(creatureId: string): void {
    this.reading.set(this.tales().length > 0);
    this.known.set(creatureId);
  }

  /** Shows the clues of a chapter as they were just saved. */
  protected hang(extras: Extras): void {
    this.campaign.value.update((campaign) => campaign && withExtras(campaign, extras));
  }

  /** Shows a note that was just kept. */
  protected keepNote(note: Noted): void {
    this.campaign.value.update((campaign) => campaign && withNote(campaign, note));
  }

  /** Chooses what a click on the map does. */
  protected use(tool: Tool): void {
    this.tool.set(tool);
    this.selectedId.set(null);
    this.markId.set(null);
    this.notice.set('');
  }

  /** Opens a part of the panel; the tool of the one that closes would be out of sight. */
  protected open(tab: Tab): void {
    if (tab === this.tab()) return;
    this.tab.set(tab);
    this.tool.set(MOVE);
  }

  /** Goes back to moving pawns. */
  protected useMove(): void {
    this.use(MOVE);
  }

  /** Adds a creature that was just created and gets ready to place it. */
  protected addCreature(creature: Creature): void {
    this.campaign.value.update((campaign) =>
      campaign ? { ...campaign, creatures: [...campaign.creatures, creature] } : campaign,
    );
    this.use({ kind: 'place', creatureId: creature.id });
  }

  /** Shows someone met on the way, in their chapter too, and gets ready to place them. */
  protected welcome({ creature, into }: Added): void {
    this.campaign.value.update((campaign) => campaign && withPerson(campaign, creature, into));
    this.use({ kind: 'place', creatureId: creature.id });
  }

  /** Shows something of the whole campaign as it was just saved. */
  protected update(part: Partial<Campaign>): void {
    this.campaign.value.update((campaign) => campaign && { ...campaign, ...part });
  }

  /** Starts an action on the cell under the pointer. */
  protected press(event: PointerEvent): void {
    if (event.button !== 0) return;
    const cell = this.cellOf(event);
    if (!isInside(this.shown(), cell)) return;
    const frame = event.currentTarget as HTMLElement;
    frame.setPointerCapture(event.pointerId);
    this.last = cell;
    this.target.set(cell);
    this.notice.set('');
    if (this.tool().kind === 'move') {
      this.pick(cell);
    } else {
      this.apply(cell, true);
    }
  }

  /** Follows the pointer: continues the stroke, or shows where the pawn would go. */
  protected follow(event: PointerEvent): void {
    const cell = this.cellOf(event);
    this.target.set(isInside(this.shown(), cell) ? cell : null);
    const tool = this.tool();
    const draft = this.draft();
    if (tool.kind !== 'draw' || !draft || !this.last) return;
    this.draft.set(paintMap(draft, line(this.last, cell), tool.brush));
    this.last = cell;
  }

  /** Ends the action: saves the stroke, or drops the pawn. */
  protected release(event: PointerEvent): void {
    const draft = this.draft();
    if (draft) this.store.commit(draft);
    const cell = this.cellOf(event);
    const moved = this.last && (cell.x !== this.last.x || cell.y !== this.last.y);
    if (this.grabbed && moved) {
      const spot = { x: cell.x - this.grabbed.x, y: cell.y - this.grabbed.y };
      const mark = this.mark();
      if (mark) this.setMark({ ...mark, ...spot });
      else this.moveSelected(spot);
    }
    this.abandon();
  }

  /** Forgets an action that the browser interrupted. */
  protected abandon(): void {
    this.draft.set(null);
    this.grabbed = null;
    this.last = null;
  }

  /** Lets the arrow keys, Enter and Delete do what the pointer does. */
  protected type(event: KeyboardEvent): void {
    const step = ARROWS[event.key];
    const cell = this.target() ?? { x: 0, y: 0 };
    if (step) {
      const next = this.target() ? { x: cell.x + step.x, y: cell.y + step.y } : cell;
      if (isInside(this.shown(), next)) this.target.set(next);
    } else if (event.key === 'Enter' || event.key === ' ') {
      if (this.tool().kind === 'move') this.pick(cell);
      else this.apply(cell);
    } else if (event.key === 'Delete' || event.key === 'Backspace') {
      this.remove(this.selected()?.id ?? pawnAt(this.shown(), cell)?.id);
    } else {
      return;
    }
    event.preventDefault();
  }

  /** Undoes with Ctrl+Z or Cmd+Z, anywhere on the page except in a field. */
  protected shortcut(event: KeyboardEvent): void {
    if (event.key === 'Escape') this.useMove();
    if (event.key !== 'z' || event.shiftKey || !(event.ctrlKey || event.metaKey)) return;
    const { target } = event;
    if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) return;
    event.preventDefault();
    this.store.undo();
  }

  /** Takes a pawn off the map. */
  protected remove(pawnId: string | undefined): void {
    if (!pawnId) return;
    this.store.commit(removePawn(this.store.state(), pawnId));
    this.selectedId.set(null);
  }

  /** Changes the size of the map and says how many pawns fell outside. */
  protected resize(event: Event, side: 'width' | 'height'): void {
    const field = event.target as HTMLInputElement;
    const value = field.valueAsNumber;
    if (!isSide(value)) {
      field.value = String(side === 'width' ? this.width() : this.height());
      return;
    }
    const before = this.store.state();
    const [width, height] = side === 'width' ? [value, this.height()] : [this.width(), value];
    const { ground } = MAP_PLACES[this.map()?.place ?? 'castle'];
    const after = resizeMap(before, width, height, ground);
    const lost = before.pawns.length - after.pawns.length;
    this.store.commit(after);
    this.target.set(null);
    this.notice.set(lost ? this.t().leftOut(lost) : '');
  }

  /** Hides a pawn from the players, or reveals it. */
  protected setHidden({ id, hidden }: Pawn): void {
    this.store.commit(changePawn(this.store.state(), id, { hidden: !hidden }));
  }

  /** Changes a trap or a note, or moves it. */
  protected setMark(mark: Mark): void {
    this.store.commit(putMark(this.store.state(), mark));
  }

  /** Takes a trap or a note away. */
  protected dropMark(): void {
    const mark = this.mark();
    if (mark) this.store.commit(removeMark(this.store.state(), mark.id));
    this.markId.set(null);
  }

  /** Finds how many cells a creature takes on each side, from its sheet. */
  private sizeOf(creatureId: string): number {
    return sizeOf(creatureOf(this.creatures(), creatureId)?.sheet.size ?? '');
  }

  /** Chooses what stands on a cell, or moves the chosen pawn there when nothing does. */
  private pick(cell: Cell): void {
    const found = pawnAt(this.shown(), cell) ?? markAt(this.shown(), cell);
    if (!found) {
      this.markId.set(null);
      return this.apply(cell);
    }
    const isMark = 'kind' in found;
    // A pawn already chosen steps on the trap instead of opening it.
    if (isMark && this.selectedId()) return this.apply(cell);
    this.grabbed = { x: cell.x - found.x, y: cell.y - found.y };
    this.selectedId.set(isMark ? null : found.id);
    this.markId.set(isMark ? found.id : null);
    if (isMark) this.tab.set('pawns');
  }

  /** Uses the current tool on a cell; a stroke stays a draft until the pointer is released. */
  private apply(cell: Cell, stroke = false): void {
    const tool = this.tool();
    const state = this.store.state();
    if (tool.kind === 'move') {
      this.moveSelected(cell);
    } else if (tool.kind === 'draw') {
      const drawn = paintMap(state, [cell], tool.brush);
      if (stroke) this.draft.set(drawn);
      else this.store.commit(drawn);
    } else if (tool.kind === 'mark') {
      const id = crypto.randomUUID();
      const mark = markAt(state, cell);
      if (!mark) this.setMark({ id, kind: 'trap', text: '', shown: false, ...cell });
      this.useMove();
      this.markId.set(mark?.id ?? id);
    } else if (tool.kind === 'party') this.placeAbsent(cell);
    else this.place(tool.creatureId, cell);
  }

  /** Places every player still missing around a cell, in one action, and names those who had no room. */
  private placeAbsent(cell: Cell): void {
    const state = this.store.state();
    const party = this.absent().map(({ id }) => ({
      id: crypto.randomUUID(),
      creatureId: id,
      unique: true,
      size: this.sizeOf(id),
    }));
    const placed = placeParty(state, party, cell);
    if (placed === state) return;
    this.store.commit(
      party
        .filter(({ id }) => placed.pawns.some((pawn) => pawn.id === id))
        .reduce((joined, { id, creatureId }) => this.join(joined, id, creatureId), placed),
    );
    this.useMove();
    const left = this.absent().map(({ name }) => name);
    this.notice.set(left.length ? this.t().fight.leftParty(left.join(', ')) : '');
  }

  /** Lets someone who arrives during a fight roll their dice. */
  private join(state: MapState, pawnId: string, creatureId: string): MapState {
    const creature = creatureOf(this.creatures(), creatureId);
    if (!creature || creature.side === 'other') return state;
    return joinFight(state, this.creatures(), pawnId, rollInitiative(creature, Math.random));
  }

  /** Places a player, or as many of the others as asked. */
  private place(creatureId: string, cell: Cell): void {
    const state = this.store.state();
    const creature = creatureOf(this.creatures(), creatureId);
    if (!creature) return;
    const unique = creature.side === 'hero';
    const ids = Array.from({ length: unique ? 1 : this.count() }, () => crypto.randomUUID());
    const wanted = { creatureId, size: this.sizeOf(creatureId), hidden: !unique && this.hiding() };
    const placed =
      ids.length > 1
        ? placeGroup(state, wanted, ids, cell)
        : placePawn(state, { ...wanted, id: ids[0]!, unique }, cell);
    const arrived = ids.filter((id) => placed.pawns.some((pawn) => pawn.id === id));
    this.store.commit(arrived.reduce((joined, id) => this.join(joined, id, creatureId), placed));
    const left = ids.length - arrived.length;
    this.notice.set(!unique && left ? this.t().fight.leftGroup(left) : '');
    if (unique && placed !== state) this.useMove();
  }

  /** Moves the selected pawn, if it can stand there. */
  private moveSelected(cell: Cell): void {
    const pawnId = this.selectedId();
    if (!pawnId) return;
    const moved = movePawn(this.store.state(), pawnId, cell);
    if (moved === this.store.state()) return;
    this.store.commit(moved);
    this.selectedId.set(null);
  }

  /** Finds the cell under the pointer. */
  private cellOf(event: PointerEvent): Cell {
    const frame = (event.currentTarget as HTMLElement).getBoundingClientRect();
    return cellAt(frame, { width: this.width(), height: this.height() }, event);
  }
}
