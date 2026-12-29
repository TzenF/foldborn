import { Component, ElementRef, computed, inject, input, signal, viewChild } from '@angular/core';
import type { Creature } from '@rules/campaign';
import {
  type Coins,
  NO_COINS,
  type Purse,
  type Treasure,
  canSpend,
  hasCoins,
  opposite,
  shareOut,
} from '@rules/loot';
import { COINS, type Coin, MAX_COINS } from '@rules/sheet';
import type { Api } from '../../core/api';
import { Language } from '../../core/language';
import { cursor } from '../../shared/cursor';
import { NumberField } from '../../shared/fields';

/** The metals that are always shown, even when there are none. */
const USUAL: readonly Coin[] = ['gp', 'sp', 'cp'];

/** The money of the whole group: what comes in, what is spent, and its share between the players. */
@Component({
  selector: 'app-purse',
  imports: [NumberField],
  templateUrl: './purse.html',
  styleUrl: './purse.scss',
})
export class PurseView {
  readonly campaignId = input.required<string>();
  readonly purse = input.required<Purse>();
  readonly heroes = input.required<readonly Creature[]>();
  /** Saves a change, and tells whether it was kept. */
  readonly act = input.required<(change: (api: Api) => Promise<Treasure>) => Promise<boolean>>();
  protected readonly t = inject(Language).texts;
  protected readonly coins = COINS;
  protected readonly limits = [0, MAX_COINS] as const;
  protected readonly shown = computed(() =>
    COINS.filter((coin) => USUAL.includes(coin) || this.purse().coins[coin]),
  );
  /** The amount being written is on screen. */
  protected readonly isOpen = signal(false);
  protected readonly amount = signal<Coins>(NO_COINS);
  protected readonly hasAmount = computed(() => hasCoins(this.amount()));
  protected readonly canSpend = computed(() => canSpend(this.purse().coins, this.amount()));
  protected readonly isEmpty = computed(() => !hasCoins(this.purse().coins));
  /** What each one would receive, and what would stay. */
  protected readonly share = computed(() => {
    const { each, left } = shareOut(this.purse().coins, this.heroes().length);
    return hasCoins(each) ? { each: this.write(each), left: this.write(left) } : null;
  });
  protected readonly received = computed(() => {
    const { share } = this.purse();
    return share && this.write(share.coins);
  });

  private readonly opener = viewChild<ElementRef<HTMLElement>>('opener');
  private readonly field = viewChild<ElementRef<HTMLElement>>('amountField');
  private readonly cursorTo = cursor();

  /** Opens the form with nothing in it, or closes it. */
  protected toggle(): void {
    this.amount.set(NO_COINS);
    this.isOpen.update((open) => !open);
    this.cursorTo(() => this.field() ?? this.opener());
  }

  /** Writes how many coins of one metal come in or go out. */
  protected set(coin: Coin, count: number | null): void {
    this.amount.update((amount) => ({ ...amount, [coin]: count ?? 0 }));
  }

  /** Adds the amount to the purse, or spends it. */
  protected async fill(isSpent: boolean): Promise<void> {
    const coins = isSpent ? opposite(this.amount()) : this.amount();
    if (await this.act()((api) => api.fillPurse(this.campaignId(), coins))) this.toggle();
  }

  /** Shares the purse, or undoes the last share. */
  protected shareIt(isUndone: boolean): void {
    const id = this.campaignId();
    void this.act()((api) => (isUndone ? api.undoShare(id) : api.sharePurse(id)));
  }

  /** Writes coins in one phrase: “43 gold, 15 silver and 2 copper”. */
  private write(coins: Coins): string {
    const { sheet, loot } = this.t();
    const words = COINS.filter((coin) => coins[coin]).map(
      (coin) => `${coins[coin]} ${sheet.coins[coin]}`,
    );
    const last = words.pop() ?? '';
    return words.length ? `${words.join(', ')} ${loot.and} ${last}` : last;
  }
}
