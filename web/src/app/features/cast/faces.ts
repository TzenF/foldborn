import { Component, input, output } from '@angular/core';
import type { Creature } from '@rules/campaign';
import { CreatureToken } from '../../shared/creature-token';

/** A row of characters: one click tells who it is. */
@Component({
  selector: 'app-faces',
  imports: [CreatureToken],
  template: `
    @for (one of creatures(); track one.id) {
      <button
        type="button"
        data-testid="face"
        [attr.aria-pressed]="one.id === chosen()"
        (click)="picked.emit(one)"
      >
        <app-creature-token [look]="one" />
        {{ one.name }}
      </button>
    }
    <ng-content />
  `,
  styles: `
    @use 'tokens' as *;

    :host {
      display: flex;
      flex-wrap: wrap;
      align-items: flex-start;
      gap: $space-3 $space-1;
      --face: #{$token-sm};
    }
    app-creature-token {
      width: var(--face);
    }
    button {
      display: grid;
      justify-items: center;
      width: calc(var(--face) + #{$space-6});
      padding: 0 $space-1 $space-1;
      border: 0;
      border-bottom: 4px solid transparent;
      background: none;
      font-size: $text-sm;
      font-weight: 700;
      line-height: 1.15;
      text-align: center;
      overflow-wrap: anywhere;
      cursor: pointer;
      &:hover {
        border-bottom-color: $color-soft;
      }
      &[aria-pressed='true'] {
        border-bottom-color: $color-hero;
      }
    }
  `,
})
export class Faces {
  readonly creatures = input.required<readonly Creature[]>();
  /** The one whose portrait is open. */
  readonly chosen = input<string | null>(null);
  readonly picked = output<Creature>();
}
