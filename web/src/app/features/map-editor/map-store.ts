import { Injectable, inject } from '@angular/core';
import type { CombatMap } from '@rules/campaign';
import { type MapState, withSizes } from '@rules/map-state';
import { Api, type Versioned } from '../../core/api';
import { Autosave } from '../../core/autosave';
import { History } from '../../core/history';

/** Saves the state of a map after each action. */
class MapSave extends Autosave<MapState> {
  mapId = '';

  /** Starts without a map. */
  constructor(private readonly api: Api) {
    super({ ground: [], things: [], pawns: [], marks: [], fight: null });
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

  /** Starts from a map just read; the pawns take the size their sheet says, if it changed since. */
  open(map: CombatMap, sizeOf: (creatureId: string) => number): void {
    const { id, version, ground, things, pawns, marks, fight } = map;
    this.save.mapId = id;
    this.save.open(version, withSizes({ ground, things, pawns, marks, fight }, sizeOf));
    this.history.forget();
  }

  /** Accepts the result of an action; an action that changed nothing leaves no trace. */
  commit(next: MapState): void {
    this.history.commit(next);
  }

  /** Goes back to the state before the last action. */
  undo(): void {
    this.history.undo();
  }
}
