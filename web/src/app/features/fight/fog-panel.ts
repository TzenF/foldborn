import { Component, computed, inject } from '@angular/core';
import { coverAll } from '@rules/fog';
import { Language } from '../../core/language';
import { ByHand } from '../../shared/by-hand';
import { FightStore } from './fight-store';

/** The tools that show a part of the map to the players while it is played, or hide it again. */
@Component({
  selector: 'app-fight-fog',
  imports: [ByHand],
  template: `
    <h2>{{ t().explore.title }}</h2>
    <p>{{ t().explore.darkHelp }}</p>
    <app-by-hand
      [tool]="store.isUncovering()"
      (used)="store.isUncovering.set($event)"
      (covered)="coverAll()"
    >
      <p>
        <strong>{{ t().explore.drag }}</strong>&ngsp;<span class="soft">{{
          t().explore.dragHelp
        }}</span>
      </p>
    </app-by-hand>
    <button type="button" class="link" data-testid="back-to-turn" (click)="store.clear()">
      {{ playing() ? t().explore.backTo(playing()) : t().fight.backToGroup }}
    </button>
  `,
  styles: `
    @use 'tokens' as *;

    :host {
      display: grid;
      gap: $space-4;
    }
    h2 {
      font-size: $title-md;
      line-height: 1.05;
    }
    p {
      line-height: 1.3;
    }
    .soft {
      color: $color-soft;
    }
    app-by-hand {
      gap: $space-4;
    }
  `,
})
export class FogPanel {
  protected readonly t = inject(Language).texts;
  protected readonly store = inject(FightStore);
  protected readonly playing = computed(() => {
    const pawn = this.store.active();
    return pawn ? this.store.nameOf(pawn) : '';
  });

  /** Hides the map again, except what the characters see right now. */
  protected coverAll(): void {
    this.store.act((scene) => coverAll(scene, this.store.isHero));
  }
}
