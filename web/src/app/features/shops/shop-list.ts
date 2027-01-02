import { Component, ElementRef, input, output, viewChildren } from '@angular/core';
import type { ItemKind } from '@rules/truth';
import { ItemIcon } from '../../shared/item-icon';
import { stepIn } from '../../shared/list-keys';

/** A line of what can be bought or sold. */
export interface ShopLine {
  readonly id: string;
  readonly name: string;
  readonly icon: ItemKind;
  /** How many there are, in words; empty when it says nothing. */
  readonly note: string;
  readonly price: string;
}

/** What can be bought or sold: a thing and its price per line, to choose with a click or with the arrow keys. */
@Component({
  selector: 'app-shop-list',
  imports: [ItemIcon],
  template: `
    @for (line of lines(); track line.id) {
      <button
        #row
        type="button"
        data-testid="line"
        [attr.aria-pressed]="line.id === chosen()"
        [tabindex]="line.id === chosen() ? 0 : -1"
        (click)="picked.emit(line.id)"
      >
        <app-item-icon [kind]="line.icon" />
        <strong>{{ line.name }}</strong>
        <span>{{ line.note }}</span>
        <b>{{ line.price }}</b>
      </button>
    }
  `,
  styles: `
    @use 'tokens' as *;

    :host {
      display: block;
    }
    button {
      display: grid;
      grid-template-columns: auto minmax(0, 1fr) auto minmax(6rem, auto);
      align-items: center;
      gap: $space-4;
      width: 100%;
      min-height: $control;
      padding: $space-1 $space-2;
      border: 0;
      border-top: $line solid $color-ground;
      background: none;
      text-align: left;
      cursor: pointer;
      &:hover {
        background: color-mix(in srgb, $color-ground 55%, transparent);
      }
      &[aria-pressed='true'] {
        background: $color-text;
        color: $color-ink;
      }
    }
    app-item-icon {
      width: 2rem;
    }
    strong {
      line-height: 1.1;
      overflow-wrap: anywhere;
    }
    span {
      color: $color-soft;
      font-size: $text-sm;
    }
    b {
      color: $color-hero;
      text-align: right;
    }
    [aria-pressed='true'] :is(span, b) {
      color: inherit;
    }
    @media (max-width: $phone) {
      button {
        grid-template-columns: auto minmax(0, 1fr) auto;
        gap: $space-1 $space-3;
      }
      span {
        grid-area: 2 / 2;
        &:empty {
          display: none;
        }
      }
      b {
        grid-area: 1 / 3;
      }
    }
  `,
  host: { '(keydown)': 'step($event)' },
})
export class ShopList {
  readonly lines = input.required<readonly ShopLine[]>();
  readonly chosen = input<string>();
  readonly picked = output<string>();
  private readonly rows = viewChildren<ElementRef<HTMLButtonElement>>('row');

  /** Goes through the list with the arrow keys. */
  protected step(event: KeyboardEvent): void {
    const at = this.rows().findIndex(({ nativeElement }) => nativeElement === event.target);
    const next = stepIn(event, at, this.lines().length);
    const line = next === null ? undefined : this.lines()[next];
    if (!line) return;
    this.picked.emit(line.id);
    this.rows()[next!]?.nativeElement.focus();
  }
}
