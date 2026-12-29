import {
  Component,
  ElementRef,
  afterRenderEffect,
  computed,
  inject,
  input,
  model,
} from '@angular/core';
import { type Choice, type Raise, pointsToPlace } from '@rules/choices';
import { BACKGROUND_POINTS } from '@rules/sheet';
import { Language } from '../../core/language';
import { ChoiceStore } from './choice-store';
import { Points } from './points';

/** The points a background gives to the abilities: where they go, or a word once they are all placed. */
@Component({
  selector: 'app-background-points',
  imports: [Points],
  template: `
    @let words = t().choices;
    <h3>{{ left() ? words.points(left()) : words.pointsPlaced(most) }}</h3>
    @if (!left()) {
      <p data-testid="points-settled">{{ words.pointsSettled }}</p>
      <button type="button" class="link" data-testid="points-again" (click)="again()">
        {{ words.pointsAgain(most) }}
      </button>
    } @else if (canRaise()) {
      <app-points [abilities]="choice().abilities" [count]="left()" [(by)]="by" />
      @if (!isThere()) {
        <p class="soft">{{ words.pointsHelp }}</p>
        @if (old(); as old) {
          <p class="soft" data-testid="old-points">{{ words.oldPoints(old.name) }}</p>
        }
      }
    } @else {
      <p class="soft" data-testid="points-empty">{{ words.pointsEmpty }}</p>
    }
  `,
  styles: `
    @use 'tokens' as *;

    :host {
      display: block;
    }
    :host(.waiting) {
      margin: (-$space-3) 0 0 (-$space-4);
      padding: $space-3 $space-4 $space-4 calc(#{$space-4} - 4px);
      border-left: 4px solid $color-hero;
      background: $color-black;
      scroll-margin-bottom: 9rem; // what stays at the bottom of the page must not hide it
    }
    h3 {
      margin-bottom: $space-3;
      font-size: $title-sm;
    }
    p {
      margin-top: $space-3;
      line-height: 1.3;
    }
    .link {
      margin-top: $space-3;
    }
  `,
  host: { '[class.waiting]': 'isWaiting()' },
})
export class BackgroundPoints {
  readonly choice = input.required<Choice>();
  readonly by = model.required<Raise>();
  protected readonly t = inject(Language).texts;
  protected readonly most = BACKGROUND_POINTS;
  private readonly store = inject(ChoiceStore);
  /** The background is already the one of the character. */
  protected readonly isThere = computed(
    () => this.store.chosen().background?.id === this.choice().id,
  );
  protected readonly left = computed(() =>
    this.isThere() ? pointsToPlace(this.store.sheet(), this.store.chosen()) : BACKGROUND_POINTS,
  );
  /** The sheet has the background, but not its points. */
  protected readonly isWaiting = computed(() => this.isThere() && this.left() > 0);
  protected readonly canRaise = computed(() =>
    this.choice().abilities.every((ability) => this.store.sheet().abilities[ability] !== null),
  );
  /** Another background, whose points are already among the abilities. */
  protected readonly old = computed(() => {
    const { background } = this.store.chosen();
    const { pointsLeft } = this.store.sheet();
    return background?.abilities.length && pointsLeft < BACKGROUND_POINTS ? background : null;
  });

  /** Brings the points that wait into sight, on the smallest screens too. */
  constructor() {
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    afterRenderEffect(() => {
      if (this.isWaiting()) host.scrollIntoView?.({ block: 'nearest' });
    });
  }

  /** Lets the points be placed after all: the sheet did not always count them. */
  protected again(): void {
    this.store.apply((sheet) => ({ ...sheet, pointsLeft: BACKGROUND_POINTS }));
  }
}
