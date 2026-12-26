import { Component, inject, input, output } from '@angular/core';
import { Language } from '../core/language';

/** A small number changed with two large buttons. */
@Component({
  selector: 'app-stepper',
  template: `
    <button
      type="button"
      data-testid="fewer"
      [attr.aria-label]="t().fight.fewer"
      [disabled]="value() <= min()"
      (click)="changed.emit(value() - 1)"
    >
      −
    </button>
    <strong data-testid="count" aria-live="polite">{{ value() }}</strong>
    <button
      type="button"
      data-testid="more"
      [attr.aria-label]="t().fight.more"
      [disabled]="value() >= max()"
      (click)="changed.emit(value() + 1)"
    >
      +
    </button>
  `,
  styles: `
    @use 'tokens' as *;

    :host {
      display: inline-flex;
      align-items: center;
      background: $color-black;
    }
    strong,
    button {
      width: $control;
      font: 400 #{$title-sm}/#{1} $font-title;
      text-align: center;
    }
    button {
      height: $control;
      padding: 0;
      border: 0;
      background: $color-action;
      cursor: pointer;
      &:hover {
        background: $color-action-light;
      }
      &:disabled {
        opacity: 0.4;
        cursor: default;
      }
    }
  `,
  host: { role: 'group' },
})
export class Stepper {
  readonly value = input.required<number>();
  readonly min = input(0);
  readonly max = input.required<number>();
  readonly changed = output<number>();
  protected readonly t = inject(Language).texts;
}
