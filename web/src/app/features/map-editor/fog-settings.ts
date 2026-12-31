import { Component, computed, inject, input, output, signal } from '@angular/core';
import { MAX_SIDE } from '@rules/board';
import { TORCH } from '@rules/fog';
import type { Fog } from '@rules/map-state';
import { Language } from '../../core/language';
import { ByHand } from '../../shared/by-hand';
import { Stepper } from '../../shared/stepper';

/** Where the reader starts from when neither a torch nor the whole view suits them, in cells. */
const OTHER = 12;

/** Whether the players only see what they have explored, and how far their characters see. */
@Component({
  selector: 'app-fog-settings',
  imports: [ByHand, Stepper],
  template: `
    <label class="check">
      <input
        #box
        type="checkbox"
        data-testid="hide-unexplored"
        [checked]="fog()?.on"
        (change)="turn(box)"
      />
      <span>{{ t().explore.hide }}</span>
    </label>
    <p>{{ t().explore.hideHelp }}</p>
    @if (fog(); as fog) {
      @if (fog.on) {
        <div class="part" role="group" aria-labelledby="fog-far">
          <strong id="fog-far">{{ t().explore.far }}</strong>
          <div class="ways">
            @for (way of ways; track way) {
              <button
                type="button"
                class="chip"
                [attr.data-testid]="'far-' + way"
                [attr.aria-pressed]="chosen() === way"
                (click)="light(way)"
              >
                {{ t().explore[way] }}
              </button>
            }
          </div>
          @if (chosen() === 'other') {
            <app-stepper
              [attr.aria-label]="t().explore.farCells"
              [value]="fog.far!"
              [min]="1"
              [max]="limit"
              (changed)="lit.emit($event)"
            />
          }
          @if (fog.far; as far) {
            <p data-testid="far">{{ t().explore.reach(t().fight.length(far), far) }}</p>
          }
        </div>
        <div class="part" role="group" aria-labelledby="fog-hand">
          <strong id="fog-hand">{{ t().explore.byHand }}</strong>
          <app-by-hand [tool]="tool()" (used)="used.emit($event)" (covered)="covered.emit()" />
        </div>
      }
    }
  `,
  styles: `
    @use 'tokens' as *;

    :host {
      display: grid;
      gap: $space-3;
      padding-bottom: $space-4;
      border-bottom: $line solid color-mix(in srgb, $color-soft 30%, transparent);
    }
    p {
      color: $color-soft;
      line-height: 1.25;
    }
    .check {
      font-weight: 700;
      line-height: 1.15;
    }
    strong {
      line-height: 1.1;
    }
    .part {
      display: grid;
      justify-items: start;
      gap: $space-2;
      > * {
        justify-self: stretch;
      }
      > app-stepper {
        justify-self: start;
      }
    }
    .ways {
      display: flex;
      gap: $space-2;
      .chip {
        flex: 1 1 auto;
        padding: 0 $space-2;
      }
    }
  `,
})
export class FogSettings {
  readonly fog = input.required<Fog | null>();
  /** The players have this map in front of them right now. */
  readonly isShown = input(false);
  /** The tool in hand: true to uncover, false to hide again. */
  readonly tool = input<boolean | null>(null);
  readonly turned = output<boolean>();
  readonly lit = output<number | null>();
  readonly used = output<boolean>();
  readonly covered = output();
  protected readonly t = inject(Language).texts;
  protected readonly limit = MAX_SIDE;
  protected readonly ways = ['noLimit', 'torch', 'other'] as const;
  /** The reader wants their own number, even when it is the one of a torch. */
  private readonly isOther = signal(false);
  protected readonly chosen = computed(() => {
    const far = this.fog()?.far ?? null;
    if (far === null) return 'noLimit';
    return far === TORCH && !this.isOther() ? 'torch' : 'other';
  });

  /** Hides the map or shows it whole; that is asked first when the players are looking at it. */
  protected turn(box: HTMLInputElement): void {
    if (!box.checked && this.isShown() && !window.confirm(this.t().explore.confirmAll))
      box.checked = true;
    else this.turned.emit(box.checked);
  }

  /** Chooses how far the characters see. */
  protected light(way: (typeof this.ways)[number]): void {
    if (way === this.chosen()) return;
    this.isOther.set(way === 'other');
    this.lit.emit(way === 'noLimit' ? null : way === 'torch' ? TORCH : OTHER);
  }
}
