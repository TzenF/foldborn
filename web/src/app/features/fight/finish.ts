import { Component, computed, inject, output, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { endFight, healthOf } from '@rules/fight';
import { type Pawn, isOut } from '@rules/map-state';
import { chapterOn } from '@rules/story';
import { Api } from '../../core/api';
import { DEMO } from '../../core/demo';
import { Language, today } from '../../core/language';
import { BoardView } from '../../shared/board-view';
import { CreatureToken } from '../../shared/creature-token';
import { SaveStatusLine } from '../../shared/save-status';
import { tokensOf } from '../../shared/tokens';
import { NoteLoot } from '../loot/note-loot';
import { FightStore } from './fight-store';

/** The end of a fight: how everyone leaves it, what becomes of the map, then a copy of the database. */
@Component({
  selector: 'app-fight-finish',
  imports: [RouterLink, BoardView, CreatureToken, NoteLoot, SaveStatusLine],
  templateUrl: './finish.html',
  styleUrl: './finish.scss',
})
export class Finish {
  /** The fight goes on, or the exploration when the fight is over. */
  readonly back = output();
  protected readonly language = inject(Language);
  protected readonly t = this.language.texts;
  protected readonly store = inject(FightStore);
  protected readonly demo = inject(DEMO);
  protected readonly keep = signal(true);
  protected readonly isOver = signal(false);
  protected readonly copy = signal<'waiting' | 'failed' | Date>('waiting');
  protected readonly copiedAt = computed(() => {
    const copy = this.copy();
    return copy instanceof Date ? copy : null;
  });
  /** How it went, counted once: ending the fight takes the defeated off the map. */
  protected readonly result = (() => {
    const scene = this.store.scene();
    const foes = scene.pawns.filter((pawn) => this.store.creatureOf(pawn)?.side === 'foe');
    const fallen = foes.filter(isOut).length;
    return { rounds: scene.fight?.round ?? 0, fallen, standing: foes.length - fallen };
  })();
  protected readonly heroes = this.store
    .creatures()
    .filter(({ side }) => side === 'hero')
    .flatMap(({ id }) => this.store.scene().pawns.filter(({ creatureId }) => creatureId === id));
  /** The map as it will be, whichever way the game master ends the fight. */
  protected readonly left = computed(() => {
    const scene = this.store.scene();
    const creatures = this.store.creatures();
    const state = scene.fight ? endFight(scene, creatures, this.keep()) : scene;
    const map = { ...state, picture: this.store.map()?.picture ?? null };
    return { map, tokens: tokensOf(map.pawns, creatures) };
  });
  /** The chapter that was being played: what they find now was found there. */
  protected readonly chapterId = computed(
    () =>
      chapterOn(this.store.mapId(), this.store.campaign.value()?.chapters ?? [], today())?.id ??
      null,
  );
  private readonly api = inject(Api);

  /** Tells how a player is doing. */
  protected healthOf(pawn: Pawn) {
    return healthOf(this.store.scene(), this.store.creatures(), pawn);
  }

  /** Ends the fight, waits until it is saved, then copies the database. */
  protected async end(): Promise<void> {
    this.store.act((scene, creatures) => endFight(scene, creatures, this.keep()), true);
    this.store.forget();
    this.isOver.set(true);
    if (!this.demo) await this.makeCopy();
  }

  /** Copies the database into a file. */
  protected async makeCopy(): Promise<void> {
    this.copy.set('waiting');
    try {
      if (!(await this.store.save.settled())) throw new Error('The end of the fight is not saved');
      this.copy.set(new Date((await this.api.makeBackup()).at));
    } catch {
      this.copy.set('failed');
    }
  }
}
