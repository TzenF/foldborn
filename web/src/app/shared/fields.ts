import {
  DestroyRef,
  Directive,
  ElementRef,
  Injector,
  afterNextRender,
  afterRenderEffect,
  booleanAttribute,
  computed,
  inject,
  input,
  output,
} from '@angular/core';
import { MAX_TEXT, MAX_WORDS } from '@rules/campaign';
import { signed } from '@rules/sheet';

/** Ties a field to a text. A long one grows with what it holds. */
@Directive({
  selector: 'input[appText], textarea[appText]',
  host: {
    autocomplete: 'off',
    '[value]': 'appText()',
    '[maxLength]': 'max() ?? longest',
    '(input)': 'type()',
  },
})
export class TextField {
  readonly appText = input.required<string>();
  readonly max = input<number>();
  readonly appTextChange = output<string>();
  private readonly field =
    inject<ElementRef<HTMLInputElement | HTMLTextAreaElement>>(ElementRef).nativeElement;
  private readonly isLong = this.field instanceof HTMLTextAreaElement;
  protected readonly longest = this.isLong ? MAX_TEXT : MAX_WORDS;

  /** Follows the text, even when it was not typed here. */
  constructor() {
    if (!this.isLong) return;
    afterRenderEffect(() => {
      this.appText();
      this.fit();
    });
    void document.fonts?.ready.then(() => this.fit());
    if (!('ResizeObserver' in globalThis)) return;
    let width = 0;
    const observer = new ResizeObserver(() => {
      if (this.field.clientWidth === width) return; // only the height changed: that is our own doing
      width = this.field.clientWidth;
      this.fit();
    });
    observer.observe(this.field);
    inject(DestroyRef).onDestroy(() => observer.disconnect());
  }

  /** Makes a long field as high as its text. */
  private fit(): void {
    this.field.style.height = 'auto';
    this.field.style.height = `${this.field.scrollHeight + 4}px`;
  }

  /** Tells what was just typed. */
  protected type(): void {
    this.appTextChange.emit(this.field.value);
  }
}

/** Ties a field to a number that may be empty. What is not a number, or is too large, is never kept. */
@Directive({
  selector: 'input[appNumber]',
  host: {
    type: 'text',
    autocomplete: 'off',
    '[inputMode]': "decimal() ? 'decimal' : 'numeric'",
    '[value]': 'shown()',
    '(focus)': 'field.select()',
    '(input)': 'late() || type()',
    '(change)': 'leave()',
  },
})
export class NumberField {
  readonly appNumber = input.required<number | null>();
  readonly limits = input.required<readonly [number, number]>();
  /** Shows a plus or a minus. */
  readonly bonus = input(false, { transform: booleanAttribute });
  readonly decimal = input(false, { transform: booleanAttribute });
  /** Waits until the reader leaves the field. */
  readonly late = input(false, { transform: booleanAttribute });
  readonly appNumberChange = output<number | null>();
  protected readonly shown = computed(() =>
    this.bonus() ? signed(this.appNumber()) : `${this.appNumber() ?? ''}`,
  );
  protected readonly field = inject<ElementRef<HTMLInputElement>>(ElementRef).nativeElement;
  private readonly injector = inject(Injector);

  /** Tells the number just typed, if it is one. */
  protected type(): void {
    const text = this.field.value.trim().replace('−', '-').replace(',', '.');
    const [least, most] = this.limits();
    const number = text === '' ? null : Number(text);
    if (number !== null) {
      if (Number.isNaN(number) || number < least || number > most) return;
      if (!this.decimal() && !Number.isInteger(number)) return;
    }
    if (number !== this.appNumber()) this.appNumberChange.emit(number);
  }

  /** Shows again what is really kept. */
  protected leave(): void {
    if (this.late()) this.type();
    afterNextRender(() => (this.field.value = this.shown()), { injector: this.injector });
  }
}
