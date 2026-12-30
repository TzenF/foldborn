import { Component, inject, input, output } from '@angular/core';
import { Language } from '../core/language';

/** A small number changed with two large buttons. */
@Component({
  selector: 'app-stepper',
  template: `
    <button
      type="button"
      data-testid="fewer"
      [attr.aria-label]="labels()?.[0] ?? t().fight.fewer"
      [disabled]="value() <= min()"
      (click)="changed.emit(value() - 1)"
    >
      −
    </button>
    <strong data-testid="count" aria-live="polite" [class.words]="words()">{{
      words() || value()
    }}</strong>
    <button
      type="button"
      data-testid="more"
      [attr.aria-label]="labels()?.[1] ?? t().fight.more"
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
    .words {
      width: $token;
      font: 700 #{$text-lg}/#{1} $font-body;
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
  /** What to write in place of the bare number: “15 ft”. */
  readonly words = input('');
  /** What the two buttons do, when it is not one less and one more. */
  readonly labels = input<readonly [less: string, more: string]>();
  readonly changed = output<number>();
  protected readonly t = inject(Language).texts;
}
