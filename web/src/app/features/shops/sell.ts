import { Component, computed, inject, input, linkedSignal, output, signal } from '@angular/core';
import type { Creature } from '@rules/campaign';
import { drawingOf } from '@rules/drawings';
import { gearNamed } from '@rules/gear';
import { type Coins, type Loot, addCoins, heldIn } from '@rules/loot';
import { type Sale, coinsOf, coinsOn, halfPrice } from '@rules/market';
import type { Truth } from '@rules/truth';
import { Language } from '../../core/language';
import { sayCoins, sayPrice } from '../../core/money';
import { CreatureToken } from '../../shared/creature-token';
import { ItemFacts } from '../../shared/item-facts';
import { ItemIcon } from '../../shared/item-icon';
import { PriceField } from '../../shared/price';
import { Stepper } from '../../shared/stepper';
import { ShopList } from './shop-list';

/** Something the players could sell, from the loot or from a sheet. */
interface Owned {
  readonly id: string;
  readonly name: string;
  readonly hides: string;
  readonly truth: Truth | null;
  readonly quantity: number;
  /** What one of them is worth new, in copper pieces, when the rules say it. */
  readonly worth: number | null;
  /** Where it is: a thing of the loot, or a line of a sheet under the name written there. */
  readonly from: Pick<Sale, 'heroId' | 'at' | 'name' | 'lootId'>;
}

/** What the players sell: something they carry or found, for half of what it is worth, or for what the reader says. */
@Component({
  selector: 'app-sell',
  imports: [CreatureToken, ItemFacts, ItemIcon, PriceField, ShopList, Stepper],
  templateUrl: './sell.html',
  styleUrl: './deal.scss',
})
export class Sell {
  readonly purse = input.required<Coins>();
  readonly heroes = input.required<readonly Creature[]>();
  readonly loot = input.required<readonly Loot[]>();
  /** The campaign offers the prices of the rules. */
  readonly hasRules = input(true);
  /** Counts the trades already made: the next one starts again from one item, at half its price. */
  readonly round = input.required<number>();
  readonly busy = input(false);
  readonly sold = output<Omit<Sale, 'shopId'>>();
  private readonly language = inject(Language);
  protected readonly t = this.language.texts;
  /** Who sells; nobody for the loot. */
  private readonly wanted = signal('');
  protected readonly hero = computed(
    () => this.heroes().find(({ id }) => id === this.wanted()) ?? null,
  );
  /** What they have, in alphabetical order. */
  private readonly things = computed((): readonly Owned[] => {
    const hero = this.hero();
    const things = hero ? this.carriedBy(hero) : this.found();
    return things.sort((a, b) => a.name.localeCompare(b.name, this.language.code()));
  });
  protected readonly lines = computed(() =>
    this.things().map((one) => ({
      id: one.id,
      name: one.name,
      icon: drawingOf(one),
      note: one.quantity > 1 ? this.t().shop.there(one.quantity) : '',
      price:
        one.worth === null ? this.t().shop.noPrice : sayPrice(halfPrice(one.worth), this.language),
    })),
  );
  private readonly picked = signal('');
  protected readonly thing = computed(
    () => this.things().find(({ id }) => id === this.picked()) ?? this.things()[0],
  );
  /** What the price and the number belong to: they start again with another thing, and after each trade. */
  protected readonly of = computed(() => `${this.thing()?.id} ${this.round()}`);
  protected readonly price = linkedSignal<string, number | null>({
    source: this.of,
    computation: () => {
      const worth = this.thing()?.worth ?? null;
      return worth === null ? null : halfPrice(worth);
    },
  });
  protected readonly quantity = linkedSignal({ source: this.of, computation: () => 1 });
  /** Says how many there are, and where the price comes from. */
  protected readonly about = computed(() => {
    const { shop } = this.t();
    const { quantity, worth } = this.thing()!;
    return [
      quantity > 1 && shop.hasMany(this.hero()?.name ?? null, quantity),
      worth === null ? shop.worthUnknown : shop.worth(sayPrice(worth, this.language)),
    ]
      .filter(Boolean)
      .join(' ');
  });
  private readonly total = computed(() => (this.price() ?? 0) * this.quantity());
  protected readonly action = computed(() => {
    const words = this.t().shop;
    return this.total() ? words.sellFor(sayPrice(this.total(), this.language)) : words.sell;
  });
  /** The money goes to everyone; what someone sells can also pay that one alone. */
  protected readonly isCommon = signal(true);
  protected readonly purses = computed(() => {
    const words = this.t().shop;
    const hero = this.hero();
    const coins = coinsOf(this.total());
    /** Writes what a purse will hold. */
    const after = (purse: Coins) => sayCoins(addCoins(purse, coins), this.language) || '0';
    return [
      { isCommon: true, name: words.toCommon, says: words.commonWill(after(this.purse())) },
      ...(hero
        ? [
            {
              isCommon: false,
              name: words.toHero(hero.name),
              says: words.heroWill(after(coinsOn(hero.sheet))),
            },
          ]
        : []),
    ];
  });

  /** Chooses who sells. */
  protected ask(id: string): void {
    this.wanted.set(id);
    this.picked.set('');
  }

  /** Reads something else. */
  protected pick(id: string): void {
    this.picked.set(id);
  }

  /** Sells it. */
  protected sell(): void {
    const [thing, price] = [this.thing(), this.price()];
    if (!thing || price === null || this.busy()) return;
    this.sold.emit({
      ...thing.from,
      quantity: this.quantity(),
      price,
      common: !this.hero() || this.isCommon(),
    });
  }

  /** Lists what nobody carries yet. */
  private found(): Owned[] {
    return this.loot()
      .filter(({ heroId }) => !heroId)
      .map(({ id, name, hides, truth, quantity }) => ({
        ...{ id, name, hides, truth, quantity },
        worth: this.worthOf(name, truth),
        from: { heroId: null, at: 0, name, lootId: id },
      }));
  }

  /** Lists what someone carries. */
  private carriedBy({ id: heroId, sheet }: Creature): Owned[] {
    return sheet.items.flatMap((item, at) => {
      const { name, hides, truth, quantity } = heldIn(item);
      if (!name || quantity < 1) return [];
      return [
        {
          ...{ id: `${heroId} ${at}`, name, hides, truth, quantity },
          worth: this.worthOf(name, truth),
          from: { heroId, at, name: item.name, lootId: null },
        },
      ];
    });
  }

  /** Finds what something is worth: what it is known to be, or what its name says. */
  private worthOf(name: string, truth: Truth | null): number | null {
    if (truth) return truth.price;
    return (this.hasRules() && gearNamed(name, this.language.code())?.price) || null;
  }
}
