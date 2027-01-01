import { Injectable, computed, inject, signal } from '@angular/core';
import { type Cell, heightOf, thingAt, widthOf } from '@rules/board';
import {
  type Campaign,
  type CombatMap,
  type Creature,
  SIDES,
  creatureOf,
  nameOf,
} from '@rules/campaign';
import { type Noted, withNote, withPerson } from '@rules/cast';
import { type Extras, withExtras } from '@rules/clues';
import { type Area, areaIn, cellsIn, layArea, pawnsOn } from '@rules/effect-area';
import {
  type Scene,
  type Vitals,
  castWith,
  changeFight,
  joinAll,
  joinFight,
  lostSpells,
  movesOf,
  nextTurn,
  owedRolls,
  pawnOf,
  rollInitiative,
  sceneOf,
  slotsOf,
  vitalsOf,
  waitingPawns,
  walk,
} from '@rules/fight';
import { explore, isNoticed, uncover } from '@rules/fog';
import { type Pawn, cellsUnder, covers, markAt, pawnAt, putMark, setArea } from '@rules/map-state';
import { Api, type Versioned } from '../../core/api';
import { Autosave } from '../../core/autosave';
import { History } from '../../core/history';
import { Language } from '../../core/language';
import { Loaded } from '../../core/loaded';
import { Notes } from '../../core/notes';
import type { Added } from '../names/stranger';
import type { TalePart } from '../map-editor/map-tale';

const NO_SCENE: Scene = {
  ground: [],
  things: [],
  pawns: [],
  marks: [],
  fight: null,
  fog: null,
  heroes: {},
};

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

/** A spell being cast, with the slots spent before it: they tell whether one was spent for it. */
export interface Cast {
  readonly name: string;
  readonly level: number;
  readonly used: readonly number[];
}

/** An area to aim at the map, with the name of the spell or the attack it comes from, if any. */
export interface Aim extends Area {
  readonly name: string;
  /** The spell to pay for with a slot; a breath or an explosion has none. */
  readonly cast?: Cast | null;
}
/** How far from its caster an area shows up at first, in cells: it must stay on screen. */
const FIRST_AIM = 4;

/** What can be open in place of the turn or of the group: how to come in, who came, who a character is, what they can do. */
export type FightPanel =
  'order' | 'tale' | 'invite' | 'linked' | 'who' | 'spells' | 'powers' | 'fog';

/** Holds the map being played, with or without a fight, what the game master chose on the map, and what to undo. */
@Injectable()
export class FightStore {
  private readonly api = inject(Api);
  private readonly t = inject(Language).texts;
  readonly campaign = new Loaded<Campaign>();
  readonly save = new FightSave(this.api);
  readonly scene = this.save.current;
  private readonly history = new History<Scene>(this.save);
  readonly creatures = computed(() => this.campaign.value()?.creatures ?? []);
  readonly mapId = signal('');
  readonly map = computed(() => this.campaign.value()?.maps.find(({ id }) => id === this.mapId()));
  readonly active = computed(() => pawnOf(this.scene(), this.scene().fight?.active));
  /** Nobody has a turn: the map is being explored. */
  readonly isExploring = computed(() => !this.scene().fight);
  /** Meanwhile, only the part of the map where the group stands is on the screen of the game master. */
  private readonly isCloser = signal(false);
  readonly isWhole = computed(() => this.scene().fight?.whole ?? !this.isCloser());
  /** Where the pages opened from here lead back. */
  readonly from = computed(() => ({
    map: this.mapId(),
    fight: this.isExploring() ? 'explore' : 1,
  }));
  /** Those who stand on the map without a turn, the players' characters first and the hidden ones last. */
  readonly onHold = computed(() => {
    const scene = this.scene();
    const ranks = new Map(
      this.creatures().map(({ id, side }, at) => [id, [SIDES.indexOf(side), at] as const]),
    );
    /** Lists what decides, in this order. */
    const keys = (pawn: Pawn) => [
      isNoticed(scene, pawn) ? 0 : 1,
      ...(ranks.get(pawn.creatureId) ?? []),
      pawn.number,
    ];
    return waitingPawns(scene)
      .map((pawn) => ({ pawn, keys: keys(pawn) }))
      .sort((a, b) => a.keys.map((key, at) => key - b.keys[at]!).find((gap) => gap) ?? 0)
      .map(({ pawn }) => pawn);
  });

  /** What was chosen on the map: pawns, or a cell for what stands there. */
  private readonly ids = signal<readonly string[]>([]);
  readonly cell = signal<Cell | null>(null);
  /** The next clicks add pawns instead of replacing the one chosen. */
  readonly several = signal(false);
  /** Another panel, that stays open until it is closed. */
  readonly panel = signal<FightPanel | null>(null);
  /** Which tool of the hidden map is in hand: the one that uncovers, or the one that hides again. */
  readonly isUncovering = signal(true);
  /** The area being aimed. */
  readonly aim = signal<Aim | null>(null);
  /** The point aimed at, in cells and parts of cells. */
  private readonly point = signal<Cell>({ x: 0, y: 0 });
  /** The area as it lies on the map while it is aimed. */
  readonly laid = computed(() => {
    const [aim, from] = [this.aim(), this.active()];
    return aim && from ? layArea(aim, from, this.point()) : null;
  });
  /** The cells it touches there, and who stands on them. */
  readonly aimed = computed(() => {
    const [laid, from] = [this.laid(), this.active()];
    return laid && from ? cellsIn(this.scene(), laid, from) : [];
  });
  readonly touched = computed(() => pawnsOn(this.scene(), this.aimed()));
  /** The area just placed, as long as it can be aimed again. */
  readonly placed = signal<Aim | null>(null);
  /** An area is on the map, in front of everyone. */
  readonly hasArea = computed(() => !!this.scene().fight?.area);
  /** How many actions were done since the area was placed: they are undone before it goes. */
  private readonly sinceArea = signal(0);
  readonly canUndo = computed(() => this.history.canUndo() || !!this.aim() || this.hasArea());

  /** The spell slots of the one who plays, from level 1 up. */
  readonly slots = computed(() => {
    const pawn = this.active();
    return pawn ? slotsOf(this.scene(), this.creatures(), pawn) : [];
  });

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
      this.letGo();
      // An area was on the map when the page closed: who it touched is chosen again.
      const { area } = map.fight ?? {};
      if (area) this.chooseOn(area);
    } else if (!this.campaign.problem()) this.campaign.problem.set('notFound');
  }

  /** The pawns that must still roll to keep their spell. */
  readonly owed = computed(() => owedRolls(this.scene()));
  /** Something waits to be read or answered in the view of the game master. */
  readonly isWaiting = computed(() => this.notices().length > 0 || this.owed().length > 0);

  /** Tells whether a creature uncovers the map: the characters of the players do. */
  readonly isHero = (creatureId: string): boolean =>
    creatureOf(this.creatures(), creatureId)?.side === 'hero';

  /**
   * Changes the fight with one of its rules, in one action to undo, with what it lets the players see. Says which spells it
   * ended, unless it was asked.
   */
  act(change: (scene: Scene, creatures: readonly Creature[]) => Scene, isAsked = false): void {
    const before = this.scene();
    this.history.commit(explore(before, change(before, this.creatures()), this.isHero));
    if (this.hasArea() && this.scene() !== before) this.sinceArea.update((count) => count + 1);
    if (isAsked) return;
    for (const pawn of lostSpells(before, this.scene()))
      this.warn(this.t().states.lost(this.nameOf(pawn), pawn.spell));
  }

  /** Goes back one action; an area that is aimed or placed is only taken away, and never comes back. */
  undo(): void {
    if (this.aim() || (this.hasArea() && !this.sinceArea())) return this.clear();
    const area = this.scene().fight?.area ?? [];
    this.history.undo((scene) => setArea(scene, area));
    this.sinceArea.update((count) => Math.max(count - 1, 0));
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

  /** Says why the players do not see a pawn; nothing when they do. */
  unseen(pawn: Pawn): string {
    const { hidden, inTheDark } = this.t().fight;
    if (pawn.hidden) return hidden;
    return isNoticed(this.scene(), pawn) ? '' : inTheDark;
  }

  /** Rolls the initiative of a creature. */
  readonly roll = (creature: Creature): number => rollInitiative(creature, Math.random);

  /** Gives a turn to someone who waits, where their dice put them. */
  letIn(pawn: Pawn): void {
    const total = this.roll(this.creatureOf(pawn)!);
    this.act((scene, creatures) => joinFight(scene, creatures, pawn.id, total));
  }

  /** Gives a turn to everyone who waits, except the hidden ones, in one action to undo. */
  letAllIn(): void {
    this.act((scene, creatures) => joinAll(scene, creatures, this.roll));
  }

  /** Shows the whole map, or only the part where the pawns are. */
  toggleWhole(): void {
    if (this.isExploring()) this.isCloser.update((isCloser) => !isCloser);
    else this.act((scene) => changeFight(scene, { whole: !scene.fight?.whole }));
  }

  /** Opens a panel, or closes it. */
  open(panel: FightPanel): void {
    const wanted = this.panel() === panel ? null : panel;
    this.clear();
    this.panel.set(wanted);
  }

  /** Lets go of everything that was chosen, and takes the area away. */
  clear(): void {
    this.letGo();
    this.dropArea();
  }

  /** Forgets what was chosen, without a change to the map. */
  private letGo(): void {
    this.ids.set([]);
    this.cell.set(null);
    this.several.set(false);
    this.panel.set(null);
    this.aim.set(null);
    this.placed.set(null);
    this.sinceArea.set(0);
  }

  /** Takes the area off the map: it is only shown, so there is nothing to undo. */
  private dropArea(): void {
    this.placed.set(null);
    this.sinceArea.set(0);
    this.save.commit(setArea(this.scene(), []));
  }

  /** Spends a spell slot of the one who plays, or gives one back. */
  spend(level: number, by: 1 | -1 = 1): void {
    const pawn = this.active();
    if (pawn) this.act((scene, creatures) => castWith(scene, creatures, pawn.id, level, by));
  }

  /** Takes a spell in hand; one that no slot pays for costs nothing. */
  castOf(name: string, level: number): Cast | null {
    const slots = this.slots();
    const isPaid = level > 0 && slots.some(({ max }, at) => max && at >= level - 1);
    return isPaid ? { name, level, used: slots.map(({ used }) => used) } : null;
  }

  /** Finds the level of the slot spent since a spell was taken in hand. */
  paidFor({ level, used }: Cast): number | null {
    const at = this.slots().findIndex(
      (slots, index) => index >= level - 1 && slots.used > (used[index] ?? 0),
    );
    return at < 0 ? null : at + 1;
  }

  /** Starts to aim an area, beside the pawn whose turn it is. */
  startAim(aim: Aim): void {
    const from = this.active();
    if (!from) return;
    this.clear();
    const middle = { x: from.x + from.size / 2, y: from.y + from.size / 2 };
    const away = from.size / 2 + Math.min(aim.size, FIRST_AIM);
    const way = middle.x > widthOf(this.scene()) / 2 ? -1 : 1;
    this.aim.set(aim);
    this.aimAt({ x: middle.x + way * away, y: middle.y });
  }

  /** Aims at a point of the map. */
  aimAt({ x, y }: Cell): void {
    const scene = this.scene();
    this.point.set({
      x: Math.min(Math.max(x, 0), widthOf(scene)),
      y: Math.min(Math.max(y, 0), heightOf(scene)),
    });
  }

  /** Aims a little further, with the arrow keys. */
  moveAim(step: Cell): void {
    const { x, y } = this.point();
    this.aimAt({ x: x + step.x, y: y + step.y });
  }

  /** Places the area in front of everyone, and chooses who it touches. */
  place(): void {
    const [aim, cells] = [this.aim(), this.aimed()];
    if (!aim || !cells.length) return;
    this.letGo();
    this.placed.set(aim);
    this.save.commit(setArea(this.scene(), cells));
    this.chooseOn(cells);
  }

  /** Takes the area that was placed back in hand. */
  aimAgain(): void {
    const [aim, point] = [this.placed(), this.point()];
    if (!aim) return;
    this.clear();
    this.aim.set(aim);
    this.point.set(point);
  }

  /** Chooses everyone who stands on some cells. */
  private chooseOn(cells: readonly Cell[]): void {
    this.several.set(true);
    this.ids.set(pawnsOn(this.scene(), cells).map(({ id }) => id));
  }

  /** Chooses a pawn, alone or with the others. */
  choose(pawnId: string, together = this.several()): void {
    const before = this.ids();
    this.panel.set(null);
    this.cell.set(null);
    if (!together) {
      this.dropArea();
      return this.ids.set([pawnId]);
    }
    this.several.set(true);
    this.ids.set(
      before.includes(pawnId) ? before.filter((id) => id !== pawnId) : [...before, pawnId],
    );
  }

  /** Chooses what is on a cell: a pawn, else a mark, else something standing there. */
  pick(cell: Cell, together = this.several()): void {
    const pawn = pawnAt(this.scene(), cell);
    if (pawn) return this.choose(pawn.id, together);
    // A click beside a pawn does not lose the area nor who it touches.
    if (this.hasArea()) return;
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
        .find((other) => other && other.id !== pawnId && !isNoticed(before, other));
      if (hidden && isNoticed(before, pawn))
        this.warn(fight.blocked(this.nameOf(pawn), this.nameOf(hidden)));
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

  /** Shows some cells to the players, or hides them again. */
  uncover(cells: readonly Cell[]): void {
    this.act((scene) => uncover(scene, cells, this.isUncovering()));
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

/** Finds the area of a spell or an attack in what its texts say, ready to be aimed. */
export function aimOf(name: string, ...texts: readonly string[]): Aim | null {
  const area = areaIn(texts.join('\n'));
  return area && { ...area, name };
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
