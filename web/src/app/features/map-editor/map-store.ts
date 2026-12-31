import { Injectable, inject } from '@angular/core';
import type { CombatMap } from '@rules/campaign';
import { explore } from '@rules/fog';
import { type MapState, withSizes } from '@rules/map-state';
import { Api, type Versioned } from '../../core/api';
import { Autosave } from '../../core/autosave';
import { History } from '../../core/history';

/** Saves the state of a map after each action. */
class MapSave extends Autosave<MapState> {
  mapId = '';

  /** Starts without a map. */
  constructor(private readonly api: Api) {
    super({ ground: [], things: [], pawns: [], marks: [], fight: null, fog: null });
  }

  /** Sends the whole state of the map. */
  protected override send(version: number, state: MapState): Promise<Versioned> {
    return this.api.saveMap(this.mapId, version, state);
  }
}

/** Holds the map being edited and what to undo. */
@Injectable()
export class MapStore {
  readonly save = new MapSave(inject(Api));
  readonly state = this.save.current;
  private readonly history = new History<MapState>(this.save);
  readonly canUndo = this.history.canUndo;
  /** Tells which creatures uncover the map. */
  private isHero: (creatureId: string) => boolean = () => false;

  /** Starts from a map just read; the pawns take the size their sheet says, if it changed since. */
  open(
    map: CombatMap,
    sizeOf: (creatureId: string) => number,
    isHero: (creatureId: string) => boolean,
  ): void {
    const { id, version, ground, things, pawns, marks, fight, fog } = map;
    this.isHero = isHero;
    this.save.mapId = id;
    this.save.open(version, withSizes({ ground, things, pawns, marks, fight, fog }, sizeOf));
    this.history.forget();
  }

  /** Accepts the result of an action, with what it lets the players see; one that changed nothing leaves no trace. */
  commit(next: MapState): void {
    this.history.commit(explore(this.state(), next, this.isHero));
  }

  /** Goes back to the state before the last action. */
  undo(): void {
    this.history.undo();
  }
}
