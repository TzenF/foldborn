import { NgTemplateOutlet } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import {
  Component,
  DestroyRef,
  ElementRef,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import type { Campaign } from '@rules/campaign';
import type { Purchase, Sale, Trade } from '@rules/market';
import { Api } from '../../core/api';
import { Invitations } from '../../core/invitations';
import { Language } from '../../core/language';
import { Loaded } from '../../core/loaded';
import { sayPrice } from '../../core/money';
import { CreatureToken } from '../../shared/creature-token';
import { cursor } from '../../shared/cursor';
import { ItemIcon } from '../../shared/item-icon';
import { Problem } from '../../shared/problem';
import { WayBack } from '../../shared/way-back';
import { CampaignBar } from '../campaign/campaign-bar';
import { ShownHere } from '../handouts/shown-here';
import { Buy } from './buy';
import { Sell } from './sell';

/** A shop: what the players buy there, and what they sell. */
@Component({
  selector: 'app-shop',
  imports: [
    RouterLink,
    Buy,
    CampaignBar,
    CreatureToken,
    ItemIcon,
    NgTemplateOutlet,
    Problem,
    Sell,
    ShownHere,
    WayBack,
  ],
  templateUrl: './shop.html',
  styleUrl: './shop.scss',
  host: { '[attr.data-world]': 'campaign.value()?.world' },
})
export class ShopPage {
  readonly id = input.required<string>();
  readonly shopId = input.required<string>();
  /** What the players do there: they buy, or they sell. */
  readonly tab = input<string>();
  /** The map, or the fight, where the merchant is. */
  readonly map = input<string>();
  readonly fight = input<string>();
  readonly pawn = input<string>();
  private readonly language = inject(Language);
  protected readonly t = this.language.texts;
  protected readonly invitations = inject(Invitations);
  protected readonly campaign = new Loaded<Campaign>();
  protected readonly from = computed(() => ({
    map: this.map(),
    fight: this.fight(),
    pawn: this.pawn(),
  }));
  protected readonly shop = computed(
    () => this.campaign.value()?.shops.find(({ id }) => id === this.shopId()) ?? null,
  );
  protected readonly keeper = computed(
    () => this.campaign.value()?.creatures.find(({ id }) => id === this.shop()?.keeperId) ?? null,
  );
  protected readonly heroes = computed(() =>
    (this.campaign.value()?.creatures ?? []).filter(({ side }) => side === 'hero'),
  );
  protected readonly isSelling = computed(() => this.tab() === 'sell');
  /** The players see this shop in place of the map. */
  protected readonly isShown = computed(
    () => this.invitations.showing().shop?.id === this.shopId(),
  );
  /** What was last bought or sold here, in one sentence. */
  protected readonly last = computed(() => {
    const trade = this.campaign.value()?.trade;
    return trade?.shopId === this.shopId() ? this.tell(trade) : '';
  });
  /** How many trades were made since the page opened. */
  protected readonly round = signal(0);
  protected readonly isBusy = signal(false);
  /** Why the last trade was refused. */
  protected readonly problem = signal('');
  private readonly undoer = viewChild<ElementRef<HTMLElement>>('undoer');
  private readonly deal = viewChild<unknown, ElementRef<HTMLElement>>('deal', { read: ElementRef });
  private readonly cursorTo = cursor();
  private readonly api = inject(Api);

  /** Reads the campaign each time the address names another shop. */
  constructor() {
    this.invitations.follow(inject(DestroyRef));
    effect(() => {
      this.id();
      this.shopId();
      untracked(() => void this.load());
    });
  }

  /** Reads the campaign. */
  protected async load(): Promise<void> {
    await this.campaign.load(() => this.api.campaign(this.id()));
    if (this.campaign.value() && !this.shop()) this.campaign.problem.set('notFound');
  }

  /** Shows the shop on the screens of the players, or takes it off. */
  protected show(): void {
    const shop = this.shop()!;
    if (this.isShown()) void this.invitations.withdraw();
    else void this.invitations.showShop(shop, this.keeper());
  }

  /** Buys something. */
  protected buy(purchase: Purchase): void {
    void this.trade(() => this.api.buy(this.shopId(), purchase));
  }

  /** Sells something. */
  protected sell(sale: Omit<Sale, 'shopId'>): void {
    void this.trade(() => this.api.sell({ ...sale, shopId: this.shopId() }));
  }

  /** Undoes the last thing bought or sold. */
  protected undo(): void {
    void this.trade(() => this.api.undoTrade(this.id()));
  }

  /** Asks the server for a trade, and shows the campaign as it is then. */
  private async trade(request: () => Promise<Campaign>): Promise<void> {
    if (this.isBusy()) return;
    this.isBusy.set(true);
    this.problem.set('');
    try {
      this.campaign.value.set(await request());
      this.round.update((round) => round + 1);
    } catch (error) {
      await this.refuse(error);
    } finally {
      this.isBusy.set(false);
      this.cursorTo(() => this.nextButton());
    }
  }

  /** Finds where the cursor goes on when the button just pressed is gone, or can no longer be pressed. */
  private nextButton(): ElementRef<HTMLElement> | undefined {
    if (!document.activeElement?.matches('body, :disabled')) return undefined;
    const gold = this.deal()?.nativeElement.querySelector<HTMLElement>('.button-main');
    return this.undoer() ?? (gold ? new ElementRef(gold) : undefined);
  }

  /** Says why a trade was refused, and reads the campaign again: another window changed something. */
  private async refuse(error: unknown): Promise<void> {
    const words = this.t().shop;
    const { status = 0, error: body = null } = error instanceof HttpErrorResponse ? error : {};
    const why = (body as { message?: string } | null)?.message ?? '';
    const isKnown = Object.hasOwn(words.refused, why);
    if (status === 400 && isKnown)
      this.problem.set(words.refused[why as keyof typeof words.refused]);
    else this.problem.set(status === 404 ? words.refused.missing : words.failed);
    const now = status ? await this.api.campaign(this.id()).catch(() => null) : null;
    if (now) this.campaign.value.set(now);
  }

  /** Says what was bought or sold, and who paid. */
  private tell({ kind, heroId, common, name, quantity, price }: Trade): string {
    const words = this.t().shop;
    const who = this.campaign.value()!.creatures.find(({ id }) => id === heroId)?.name ?? null;
    const purse = common ? null : who;
    const paid = sayPrice(price, this.language);
    return kind === 'buy'
      ? words.bought(who ?? '', name, quantity, paid, purse)
      : words.sold(who, name, quantity, paid, purse);
  }
}
