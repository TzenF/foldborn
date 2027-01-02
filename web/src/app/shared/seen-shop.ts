import { Component, computed, inject, input } from '@angular/core';
import type { SeenShop } from '@rules/market';
import { Language } from '../core/language';
import { sayPrice } from '../core/money';
import { CreatureToken } from './creature-token';

/** A shop as the players see it, over the whole screen: what it sells, for how much, and what is sold out. */
@Component({
  selector: 'app-seen-shop',
  imports: [CreatureToken],
  template: `
    <header>
      @if (shop().keeper; as keeper) {
        <app-creature-token [look]="keeper" />
      }
      <div>
        <h1 data-testid="seen-shop">{{ shop().name }}</h1>
        @if (shop().keeper; as keeper) {
          <p class="soft">{{ t().shop.keptBy(keeper.name, shop().name) }}</p>
        }
      </div>
    </header>
    <ul>
      @for (ware of wares(); track $index) {
        <li data-testid="seen-ware" [class.gone]="ware.isGone">
          <strong>{{ ware.name }}</strong>
          <span>{{ ware.note }}</span>
          <b>{{ ware.price }}</b>
        </li>
      }
    </ul>
  `,
  styles: `
    @use 'tokens' as *;

    :host {
      display: block;
      width: 100%;
      height: 100%;
      padding: $space-4;
      background: linear-gradient($color-panel, $color-ground-deep);
      color: $color-text;
      overflow-y: auto;
    }
    header {
      display: flex;
      align-items: center;
      gap: $space-3;
      margin-bottom: $space-4;
    }
    app-creature-token {
      flex: none;
      width: 4rem;
    }
    h1 {
      font-size: $title-md;
      overflow-wrap: anywhere;
    }
    // On a large screen, several columns: nobody can scroll it from the table.
    ul {
      columns: 24rem auto;
      column-gap: $space-12;
      margin: 0;
      padding: 0;
      list-style: none;
    }
    li {
      display: grid;
      grid-template-columns: minmax(0, 1fr) auto auto;
      align-items: baseline;
      gap: $space-3;
      padding: $space-3 0;
      border-top: $line solid $color-ground;
      line-height: 1.2;
      break-inside: avoid;
    }
    strong {
      overflow-wrap: anywhere;
    }
    span {
      color: $color-soft;
      font-size: $text-sm;
    }
    b {
      min-width: 4rem;
      color: $color-hero;
      text-align: right;
    }
    .gone :is(strong, b) {
      opacity: 0.55;
    }
  `,
  host: { tabindex: '0' },
})
export class SeenShopView {
  readonly shop = input.required<SeenShop>();
  private readonly language = inject(Language);
  protected readonly t = this.language.texts;
  protected readonly wares = computed(() => {
    const words = this.t().shop;
    return this.shop().wares.map(({ name, price, quantity }) => ({
      name,
      isGone: quantity === 0,
      note: quantity === null ? '' : words.left(quantity),
      price: price === null ? words.askPrice : sayPrice(price, this.language),
    }));
  });
}
