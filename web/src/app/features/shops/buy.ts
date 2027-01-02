import { Component, computed, inject, input, linkedSignal, output, signal } from '@angular/core';
import type { Creature } from '@rules/campaign';
import { drawingOf } from '@rules/drawings';
import { type Coins, addCoins } from '@rules/loot';
import {
  type Purchase,
  type Shop,
  type Ware,
  coinsOn,
  inOrder,
  payment,
  totalOf,
} from '@rules/market';
import { MAX_QUANTITY } from '@rules/sheet';
import { Language } from '../../core/language';
import { sayCoins, sayPrice } from '../../core/money';
import { CreatureToken } from '../../shared/creature-token';
import { ItemFacts } from '../../shared/item-facts';
import { PriceField } from '../../shared/price';
import { Stepper } from '../../shared/stepper';
import { ShopList } from './shop-list';

/** What the players buy: something from the shop, for one of them, paid by the common purse or by their own. */
@Component({
  selector: 'app-buy',
  imports: [CreatureToken, ItemFacts, PriceField, ShopList, Stepper],
  templateUrl: './buy.html',
  styleUrl: './deal.scss',
})
export class Buy {
  readonly shop = input.required<Shop>();
  readonly purse = input.required<Coins>();
  readonly heroes = input.required<readonly Creature[]>();
  /** Counts the trades already made: the next one starts again from one item, at the price of the shop. */
  readonly round = input.required<number>();
  readonly busy = input(false);
  readonly bought = output<Purchase>();
  private readonly language = inject(Language);
  protected readonly t = this.language.texts;
  private readonly wares = computed(() => inOrder(this.shop().wares));
  protected readonly lines = computed(() =>
    this.wares().map((ware) => ({
      id: ware.id,
      name: ware.name,
      icon: drawingOf(ware),
      note: ware.quantity === null ? '' : this.t().shop.left(ware.quantity),
      price: ware.price === null ? this.t().shop.noPrice : sayPrice(ware.price, this.language),
    })),
  );
  private readonly picked = signal('');
  protected readonly ware = computed(
    (): Ware | undefined => this.wares().find(({ id }) => id === this.picked()) ?? this.wares()[0],
  );
  /** What the price and the number belong to: they start again with another thing, and after each trade. */
  protected readonly of = computed(() => `${this.ware()?.id} ${this.round()}`);
  protected readonly price = linkedSignal<string, number | null>({
    source: this.of,
    computation: () => this.ware()?.price ?? null,
  });
  protected readonly quantity = linkedSignal({ source: this.of, computation: () => 1 });
  protected readonly most = computed(() => this.ware()?.quantity ?? MAX_QUANTITY);
  private readonly wanted = signal('');
  /** Who receives it: the same one until the reader chooses another. */
  protected readonly hero = computed(
    () => this.heroes().find(({ id }) => id === this.wanted()) ?? this.heroes()[0],
  );
  protected readonly isCommon = signal(true);
  private readonly total = computed(() => {
    const price = this.price();
    return price === null ? null : price * this.quantity();
  });
  protected readonly action = computed(() => {
    const total = this.total();
    const words = this.t().shop;
    return total ? words.buyFor(sayPrice(total, this.language)) : words.buy;
  });
  /** The two ways to pay: what each purse holds, and what would be left or is missing. */
  protected readonly payers = computed(() => {
    const words = this.t().shop;
    const hero = this.hero();
    const own = hero && coinsOn(hero.sheet);
    return [
      { isCommon: true, name: words.common, ...this.afford(this.purse(), words.has('')) },
      ...(hero && own
        ? [{ isCommon: false, name: hero.name, ...this.afford(own, words.hasNothing) }]
        : []),
    ];
  });
  protected readonly canBuy = computed(
    () =>
      !!this.hero() &&
      this.most() > 0 &&
      this.payers().some(({ isCommon, canPay }) => canPay && isCommon === this.isCommon()),
  );

  /** Reads something else. */
  protected pick(id: string): void {
    this.picked.set(id);
  }

  /** Chooses who receives it. */
  protected give({ id }: Creature): void {
    this.wanted.set(id);
  }

  /** Buys it. */
  protected buy(): void {
    const [ware, hero, price] = [this.ware(), this.hero(), this.price()];
    if (!ware || !hero || price === null || this.busy()) return;
    this.bought.emit({
      wareId: ware.id,
      heroId: hero.id,
      quantity: this.quantity(),
      price,
      common: this.isCommon(),
    });
  }

  /** Says what a purse holds, then what paying would leave in it, or what it lacks. */
  private afford(purse: Coins, nothing: string): { canPay: boolean; says: string } {
    const words = this.t().shop;
    const total = this.total();
    const held = totalOf(purse) ? words.has(sayCoins(purse, this.language)) : nothing;
    if (total === null) return { canPay: false, says: held };
    const coins = payment(purse, total);
    if (!coins) {
      const missing = sayPrice(total - totalOf(purse), this.language);
      return { canPay: false, says: `${held} ${words.missing(missing)}` };
    }
    const left = sayCoins(addCoins(purse, coins), this.language);
    return { canPay: true, says: total ? `${held} ${words.willStay(left)}` : held };
  }
}
