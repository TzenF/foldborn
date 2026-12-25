import { Component, computed, inject, input, output, signal } from '@angular/core';
import { Language } from '../../core/language';

const LENGTH = 4;

/** The four digits, for a player who typed the address by hand. */
@Component({
  selector: 'app-keypad',
  template: `
    <section>
      <img src="/die.svg" alt="" />
      <h1>{{ t().table.join }}</h1>
      <p>{{ t().table.typeCode }}</p>
      <div
        class="digits"
        role="img"
        data-testid="digits"
        [attr.aria-label]="t().table.digits(typed())"
      >
        @for (digit of places(); track $index) {
          <span [class.typed]="digit">{{ digit }}</span>
        }
      </div>
      <p class="problem" role="alert" data-testid="problem">{{ problem() }}</p>
    </section>
    <div class="keys">
      @for (key of keys; track key) {
        <button type="button" data-testid="key" [disabled]="busy()" (click)="press(key)">
          {{ key }}
        </button>
      }
      <button
        type="button"
        class="erase"
        data-testid="erase"
        [attr.aria-label]="t().table.erase"
        [disabled]="busy()"
        (click)="erase()"
      >
        <svg viewBox="0 0 56 40" aria-hidden="true">
          <path d="M18 3H53V37H18L3 20ZM27 13L41 27M41 13L27 27" />
        </svg>
      </button>
    </div>
  `,
  styleUrl: './keypad.scss',
  host: { '(window:keydown)': 'type($event)' },
})
export class Keypad {
  /** Why the last code was refused. */
  readonly problem = input('');
  /** A code is being tried. */
  readonly busy = input(false);
  readonly entered = output<string>();
  protected readonly t = inject(Language).texts;
  protected readonly keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'];
  protected readonly typed = signal('');
  protected readonly places = computed(() =>
    Array.from({ length: LENGTH }, (_, at) => this.typed()[at] ?? ''),
  );

  /** Adds a digit; the fourth one sends the code. */
  protected press(key: string): void {
    if (this.busy()) return;
    const typed = `${this.typed()}${key}`;
    this.typed.set(typed.length < LENGTH ? typed : '');
    if (typed.length === LENGTH) this.entered.emit(typed);
  }

  /** Takes the last digit away. */
  protected erase(): void {
    this.typed.update((typed) => typed.slice(0, -1));
  }

  /** Accepts the digits of a real keyboard. */
  protected type(event: KeyboardEvent): void {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (/^\d$/.test(event.key)) this.press(event.key);
    else if (event.key === 'Backspace') this.erase();
  }
}
