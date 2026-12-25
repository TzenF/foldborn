import { Injectable, computed, inject, signal } from '@angular/core';
import { type Cell, thingAt } from '@rules/board';
import { type Campaign, type CombatMap, type Creature, creatureOf, nameOf } from '@rules/campaign';
import { type Noted, withNote, withPerson } from '@rules/cast';
import { type Extras, withExtras } from '@rules/clues';
import {
  type Scene,
  type Vitals,
  lostSpells,
  movesOf,
  nextTurn,
  owedRolls,
  pawnOf,
  sceneOf,
  vitalsOf,
  walk,
} from '@rules/fight';
import { type Pawn, cellsUnder, covers, markAt, pawnAt, putMark } from '@rules/map-state';
import { Api, type Versioned } from '../../core/api';
import { Autosave } from '../../core/autosave';
import { History } from '../../core/history';
import { Language } from '../../core/language';
import { Loaded } from '../../core/loaded';
import { Notes } from '../../core/notes';
import type { Added } from '../names/stranger';
import type { TalePart } from '../map-editor/map-tale';

const NO_SCENE: Scene = { ground: [], things: [], pawns: [], marks: [], fight: null, heroes: {} };

/** Saves a fight after each action: the map, and the hit points of the players on their sheets. */
export class FightSave extends Autosave<Scene> {
  private mapId = '';
  /** The sheets of the players as the database has them. */
  private readonly sheets = new Map<string, { version: number; vitals: Vitals }>();

  /** What the server is being asked: a note and a save about the same sheet go one after the other. */
  private last: Promise<unknown> = Promise.resolve();

  /** Starts without a fight. */
  constructor(private readonly api: Api) {
    super(NO_SCENE);
  }

  /** Starts from what was just read. */
  read(map: CombatMap, creatures: readonly Creature[]): void {
    this.mapId = map.id;
    this.sheets.clear();
    for (const { id, version, sheet } of creatures)
      this.sheets.set(id, { version, vitals: vitalsOf(sheet) });
    this.open(map.version, sceneOf(map, creatures));
  }

  /** Adds a note to a sheet, then goes on from the version it now has. */
  note(write: () => Promise<Noted>): Promise<Noted> {
    return this.afterLast(async () => {
      const noted = await write();
      const sheet = this.sheets.get(noted.id);
      // Any other jump of the version comes from another window: the next save must say so.
      if (sheet && noted.version === sheet.version + 1)
        this.sheets.set(noted.id, { ...sheet, version: noted.version });
      return noted;
    });
  }

  /** Sends the map once the last request is over. */
  protected override send(version: number, scene: Scene): Promise<Versioned> {
    return this.afterLast(() => this.write(version, scene));
  }

  /** Waits for the last request, whether it worked or not. */
  private afterLast<T>(work: () => Promise<T>): Promise<T> {
    const done = this.last.then(work);
    this.last = done.catch(() => undefined);
    return done;
  }

  /** Sends the map, and only the sheets that changed. */
  private async write(version: number, { heroes, ...state }: Scene): Promise<Versioned> {
    const changed = Object.entries(heroes).flatMap(([id, vitals]) => {
      const sheet = this.sheets.get(id)!;
      return isSame(sheet.vitals, vitals) ? [] : [{ id, version: sheet.version, vitals }];
    });
    const sent = changed.map(({ id, version, vitals: { maxHp: _, ...vitals } }) => ({
      id,
      version,
      ...vitals,
    }));
    const saved = await this.api.saveMap(this.mapId, version, state, sent);
    for (const { id, version, vitals } of changed)
      this.sheets.set(id, { version: version + 1, vitals });
    return saved;
  }
}

/** Tells whether a player is doing exactly as before. */
function isSame(one: Vitals, two: Vitals): boolean {
  return (Object.keys(one) as (keyof Vitals)[]).every((key) => one[key] === two[key]);
}

/** Holds the fight being played, what the game master chose on the map, and what to undo. */
@Injectable()
export class FightStore {
  private readonly api = inject(Api);
  private readonly t = inject(Language).texts;
  readonly campaign = new Loaded<Campaign>();
  readonly save = new FightSave(this.api);
  readonly scene = this.save.current;
  private readonly history = new History<Scene>(this.save);
  readonly canUndo = this.history.canUndo;
  readonly creatures = computed(() => this.campaign.value()?.creatures ?? []);
  readonly mapId = signal('');
  readonly map = computed(() => this.campaign.value()?.maps.find(({ id }) => id === this.mapId()));
  readonly active = computed(() => pawnOf(this.scene(), this.scene().fight?.active));

  /** What was chosen on the map: pawns, or a cell for what stands there. */
  private readonly ids = signal<readonly string[]>([]);
  readonly cell = signal<Cell | null>(null);
  /** The next clicks add pawns instead of replacing the one chosen. */
  readonly several = signal(false);
  /** Another panel, that stays open until it is closed. `invite` shows how to come in, `linked` who came, `who` who a character is. */
  readonly panel = signal<'order' | 'tale' | 'invite' | 'linked' | 'who' | null>(null);
  /** What is read in the panel of the chapter; it stays the same until the end of the fight. */
  readonly part = signal<TalePart>('text');
  readonly chosen = computed(() => this.ids().flatMap((id) => pawnOf(this.scene(), id) ?? []));
  readonly mark = computed(() => {
    const cell = this.cell();
    return cell ? markAt(this.scene(), cell) : undefined;
  });
  readonly thing = computed(() => {
    const cell = this.cell();
    return cell && !this.mark() ? thingAt(this.scene(), cell) : undefined;
  });
  /** What only the game master must know, until they have read it. */
  readonly notices = signal<readonly string[]>([]);

  /** Reads the campaign and opens the fight of one of its maps. */
  async load(campaignId: string, mapId: string): Promise<void> {
    await this.campaign.load(() => this.api.campaign(campaignId));
    this.mapId.set(mapId);
    const map = this.map();
    if (map) {
      this.save.read(map, this.creatures());
      this.history.forget();
      this.notices.set([]);
      this.clear();
    } else if (!this.campaign.problem()) this.campaign.problem.set('notFound');
  }

  /** The pawns that must still roll to keep their spell. */
  readonly owed = computed(() => owedRolls(this.scene()));
  /** Something waits to be read or answered in the view of the game master. */
  readonly isWaiting = computed(() => this.notices().length > 0 || this.owed().length > 0);

  /** Changes the fight with one of its rules, in one action to undo. Says which spells it ended, unless it was asked. */
  act(change: (scene: Scene, creatures: readonly Creature[]) => Scene, isAsked = false): void {
    const before = this.scene();
    this.history.commit(change(before, this.creatures()));
    if (isAsked) return;
    for (const pawn of lostSpells(before, this.scene()))
      this.warn(this.t().states.lost(this.nameOf(pawn), pawn.spell));
  }

  /** Goes back one action. */
  undo(): void {
    this.history.undo();
    this.notices.set([]);
  }

  /** Forgets what can be undone: a fight that begins does not go back to its preparation. */
  forget(): void {
    this.history.forget();
  }

  /** Names a pawn in full. */
  nameOf(pawn: Pawn): string {
    const creature = this.creatureOf(pawn);
    return creature ? nameOf(creature, pawn) : '';
  }

  /** Finds the creature of a pawn. */
  creatureOf(pawn: Pawn): Creature | undefined {
    return creatureOf(this.creatures(), pawn.creatureId);
  }

  /** Lets go of everything that was chosen. */
  clear(): void {
    this.ids.set([]);
    this.cell.set(null);
    this.several.set(false);
    this.panel.set(null);
  }

  /** Chooses a pawn, alone or with the others. */
  choose(pawnId: string, together = this.several()): void {
    const before = this.ids();
    this.panel.set(null);
    this.cell.set(null);
    if (!together) return this.ids.set([pawnId]);
    this.several.set(true);
    this.ids.set(
      before.includes(pawnId) ? before.filter((id) => id !== pawnId) : [...before, pawnId],
    );
  }

  /** Chooses what is on a cell: a pawn, else a mark, else something standing there. */
  pick(cell: Cell, together = this.several()): void {
    const pawn = pawnAt(this.scene(), cell);
    if (pawn) return this.choose(pawn.id, together);
    this.clear();
    if (markAt(this.scene(), cell) || thingAt(this.scene(), cell)) this.cell.set(cell);
  }

  /** Moves a pawn, and warns of what waits where it stops. */
  move(pawnId: string, cell: Cell): void {
    const before = this.scene();
    const pawn = pawnOf(before, pawnId);
    if (!pawn) return;
    this.act((scene, creatures) => walk(scene, creatures, pawnId, cell));
    const { fight } = this.t();
    const after = pawnOf(this.scene(), pawnId)!;
    if (this.scene() === before) {
      const hidden = cellsUnder({ ...cell, size: pawn.size })
        .map((under) => pawnAt(before, under))
        .find((other) => other?.hidden && other.id !== pawnId);
      if (hidden && !pawn.hidden) this.warn(fight.blocked(this.nameOf(pawn), this.nameOf(hidden)));
      return;
    }
    for (const mark of before.marks) {
      if (!covers(after, mark) || covers(pawn, mark)) continue;
      const say = mark.kind === 'trap' ? fight.trapped : fight.noted;
      this.warn(say(this.nameOf(pawn), mark.text));
    }
  }

  /** Moves the active pawn so that it covers a cell where it can go. */
  moveActive(cell: Cell): void {
    const pawn = this.active();
    if (!pawn) return;
    const spots = movesOf(this.scene(), this.creatures());
    const spot =
      spots.find(({ x, y }) => x === cell.x && y === cell.y) ??
      spots.find((place) => covers({ ...place, size: pawn.size }, cell));
    if (spot) this.move(pawn.id, { x: spot.x, y: spot.y });
  }

  /** Passes to the next creature. */
  next(): void {
    const played = this.active();
    const { state, ended } = nextTurn(this.scene());
    this.act(() => state);
    this.clear();
    for (const name of ended)
      this.warn(this.t().fight.stateEnded(played ? this.nameOf(played) : '', name));
  }

  /** Shows a note that was just kept. */
  noted(note: Noted): void {
    this.campaign.value.update((campaign) => campaign && withNote(campaign, note));
  }

  /** Shows something of the whole campaign as it was just saved. */
  update(part: Partial<Campaign>): void {
    this.campaign.value.update((campaign) => campaign && { ...campaign, ...part });
  }

  /** Shows someone met during the fight, and who they are. */
  welcome({ creature, into }: Added): void {
    this.campaign.value.update((campaign) => campaign && withPerson(campaign, creature, into));
    if (into) this.panel.set('tale');
    else this.warn(this.t().names.added(creature.name));
  }

  /** Shows the clues of a chapter as they were just saved. */
  hang(extras: Extras): void {
    this.campaign.value.update((campaign) => campaign && withExtras(campaign, extras));
  }

  /** Changes the mark chosen. */
  setMark(mark: Parameters<typeof putMark>[1]): void {
    this.act((scene) => putMark(scene, mark));
  }

  /** Keeps a message for the game master alone. */
  private warn(message: string): void {
    this.notices.update((notices) => [...notices, message]);
  }
}

/** Adds notes during a fight, without crossing the hit points being saved on the same sheet. */
@Injectable()
export class FightNotes extends Notes {
  private readonly store = inject(FightStore);

  /** Adds a note when its turn comes. */
  override add(creatureId: string, text: string): Promise<Noted> {
    return this.store.save.note(() => super.add(creatureId, text));
  }
}
