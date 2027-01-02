import { HttpErrorResponse } from '@angular/common/http';
import {
  Component,
  ElementRef,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { MAX_NAME, MAX_WORDS } from '@rules/campaign';
import { plain } from '@rules/choices';
import { drawingOf } from '@rules/drawings';
import { GEAR, gearNamed } from '@rules/gear';
import { readFound } from '@rules/loot';
import { plainTruth, truthOf, usualBase } from '@rules/magic';
import { MAX_WARES, type ShopContent, type Ware, inOrder, readPrice } from '@rules/market';
import { MAX_QUANTITY } from '@rules/sheet';
import { STOCKS, type StockKind, readyStock, wareOf } from '@rules/stocks';
import { Api } from '../../core/api';
import { Language } from '../../core/language';
import { sayPrice } from '../../core/money';
import { isSame } from '../../core/same';
import { cursor } from '../../shared/cursor';
import { NumberField, TextField } from '../../shared/fields';
import { ItemFacts } from '../../shared/item-facts';
import { ItemIcon } from '../../shared/item-icon';
import { Problem } from '../../shared/problem';
import { CampaignBar } from '../campaign/campaign-bar';
import { OwnStore } from '../choices/own-store';
import { ItemChooser } from '../items/item-chooser';
import type { Put } from '../items/item-put';
import { MagicItems } from '../items/magic-items';

/** A shop with nothing in it yet. */
const EMPTY: ShopContent = { name: '', keeperId: null, wares: [] };

/** The page that makes a shop, or changes one: who keeps it, what it sells, and for how much. */
@Component({
  selector: 'app-shop-form',
  imports: [
    RouterLink,
    CampaignBar,
    ItemChooser,
    ItemFacts,
    ItemIcon,
    NumberField,
    Problem,
    TextField,
  ],
  providers: [OwnStore],
  templateUrl: './shop-form.html',
  styleUrl: './shop-form.scss',
  host: { '[attr.data-world]': 'store.campaign.value()?.world' },
})
export class ShopFormPage {
  readonly id = input.required<string>();
  /** The shop to change; none for a new one. */
  readonly shopId = input<string>();
  /** Set while a magic item is being chosen, in place of the form. */
  readonly tab = input<string>();
  readonly name = input<string>();
  readonly item = input<string>();
  readonly map = input<string>();
  readonly fight = input<string>();
  readonly pawn = input<string>();
  private readonly language = inject(Language);
  protected readonly t = this.language.texts;
  protected readonly store = inject(OwnStore);
  protected readonly limits = {
    name: MAX_NAME,
    ware: MAX_WORDS,
    quantity: [0, MAX_QUANTITY] as const,
    wares: MAX_WARES,
  };
  protected readonly stocks = STOCKS;
  protected readonly drawingOf = drawingOf;
  protected readonly content = signal<ShopContent>(EMPTY);
  /** The stock the list was filled from. */
  protected readonly stock = signal<StockKind | null>(null);
  /** What the shop sold before its stock was replaced, to undo it. */
  protected readonly replaced = signal<readonly Ware[] | null>(null);
  protected readonly hasRules = computed(() => !this.store.hidden().includes('items'));
  /** The names offered while typing: the ordinary objects, then the magic ones. */
  protected readonly known = computed(() => {
    if (!this.hasRules()) return [];
    const at = this.language.code() === 'en' ? 0 : 1;
    return [...GEAR.map(({ name }) => name[at]), ...this.magic.ready().map(({ name }) => name)];
  });
  /** Those who can keep the shop, and whether they already keep another one. */
  protected readonly keepers = computed(() => {
    const campaign = this.store.campaign.value();
    if (!campaign) return [];
    const taken = campaign.shops.filter(({ id }) => id !== this.shopId());
    return inOrder(campaign.creatures.filter(({ side }) => side === 'other')).map((one) => ({
      id: one.id,
      name: one.name,
      isTaken: taken.some(({ keeperId }) => keeperId === one.id),
    }));
  });
  protected readonly typed = signal('');
  /** The thing whose price could not be read. */
  protected readonly unread = signal<string | null>(null);
  protected readonly isBusy = signal(false);
  protected readonly problem = signal('');
  /** Where the reader goes back: to the shop, or to the loot for a new one. */
  protected readonly back = computed(() => [
    '/campaigns',
    this.id(),
    ...(this.shopId() ? ['shops', this.shopId()!] : ['loot']),
  ]);
  protected readonly from = computed(() => ({
    map: this.map(),
    fight: this.fight(),
    pawn: this.pawn(),
  }));
  private readonly chooser = viewChild(ItemChooser);
  private readonly another = viewChild<ElementRef<HTMLElement>>('another');
  private readonly magic = inject(MagicItems);
  private readonly api = inject(Api);
  private readonly router = inject(Router);
  private readonly cursorTo = cursor();
  /** The shop as it is kept, and its version. */
  private before: ShopContent = EMPTY;
  private version = 0;

  /** Opens the form each time the address names another shop. */
  constructor() {
    effect(() => {
      this.id();
      this.shopId();
      untracked(() => void this.load());
    });
  }

  /** Reads the campaign, then the shop to change. */
  protected async load(): Promise<void> {
    await this.store.load(this.id());
    const shop = this.store.campaign.value()?.shops.find(({ id }) => id === this.shopId());
    if (this.shopId() && this.store.campaign.value() && !shop) {
      this.store.campaign.problem.set('notFound');
      return;
    }
    const { name, keeperId, wares } = shop ?? EMPTY;
    this.before = { name, keeperId, wares: inOrder(wares) };
    this.version = shop?.version ?? 0;
    this.content.set(this.before);
    this.stock.set(shop ? null : 'empty');
  }

  /** Changes a part of the shop. */
  protected set(part: Partial<ShopContent>): void {
    this.content.update((content) => ({ ...content, ...part }));
  }

  /** Fills the shop from a ready-made stock, in place of what it sold. */
  protected async fill(kind: StockKind): Promise<void> {
    await this.magic.loaded;
    const { wares } = this.content();
    const code = this.language.code();
    this.replaced.set(wares.length ? wares : null);
    this.set({
      wares: readyStock(kind, code, this.magic.ready(), () => crypto.randomUUID()),
    });
    this.stock.set(kind);
    this.unread.set(null);
  }

  /** Puts back what the shop sold before its stock was replaced. */
  protected undo(): void {
    this.set({ wares: this.replaced()! });
    this.replaced.set(null);
    this.stock.set(null);
  }

  /** Adds something by its name: when the rules know it, its price comes with it. */
  protected async add(event: Event): Promise<void> {
    event.preventDefault();
    const typed = this.typed().trim();
    if (!typed || this.content().wares.length >= MAX_WARES) return;
    this.typed.set('');
    const { name, quantity } = readFound(typed);
    await this.magic.loaded;
    this.put(this.wareNamed(name, quantity > 1 ? quantity : null));
    this.cursorTo(() => this.another());
  }

  /** Adds a magic item chosen in its own list, then comes back to the form. */
  protected async take({ truth, hides }: Put): Promise<void> {
    this.put(wareOf(crypto.randomUUID(), truth, { hides, quantity: 1 }));
    await this.leaveChooser();
  }

  /** Comes back from the list of the magic items. */
  protected async goBack(): Promise<void> {
    if (this.chooser()?.canLeave() ?? true) await this.leaveChooser();
  }

  /** Writes a price the way people say it; what cannot be read stays in the field, and the page says so. */
  protected price({ id, price }: Ware, field: HTMLInputElement): void {
    const typed = field.value.trim();
    const read = typed ? readPrice(typed) : null;
    if (typed && read === null) {
      this.unread.set(id);
      return;
    }
    this.unread.set(null);
    if (read !== price) this.change(id, { price: read });
    field.value = this.say(read);
  }

  /** Writes a price in a field; nothing when there is none. */
  protected say(price: number | null): string {
    return price === null ? '' : sayPrice(price, this.language);
  }

  /** Changes something the shop sells. */
  protected change(id: string, part: Partial<Ware>): void {
    this.set({
      wares: this.content().wares.map((ware) => (ware.id === id ? { ...ware, ...part } : ware)),
    });
  }

  /** Takes something out of the shop. */
  protected takeOut(id: string): void {
    this.set({ wares: this.content().wares.filter((ware) => ware.id !== id) });
    if (this.unread() === id) this.unread.set(null);
    this.cursorTo(() => this.another());
  }

  /** Keeps the shop, then opens it. */
  protected async keep(event: Event): Promise<void> {
    event.preventDefault();
    const content = { ...this.content(), name: this.content().name.trim() };
    if (!content.name || this.isBusy() || this.unread()) return;
    this.isBusy.set(true);
    this.problem.set('');
    try {
      const shopId = this.shopId();
      const { id } = shopId
        ? { ...(await this.api.saveShop(shopId, this.version, content)), id: shopId }
        : await this.api.addShop(this.id(), content);
      this.before = this.content();
      await this.router.navigate(['/campaigns', this.id(), 'shops', id], {
        queryParams: this.from(),
      });
    } catch (error) {
      this.problem.set(this.reasonOf(error));
    } finally {
      this.isBusy.set(false);
    }
  }

  /** Puts the shop in the trash. */
  protected async remove(): Promise<void> {
    if (!window.confirm(this.t().shop.confirmRemove)) return;
    try {
      await this.api.throwAway('shops', this.shopId()!);
      this.before = this.content();
      await this.router.navigate(['/campaigns', this.id(), 'loot'], { queryParams: this.from() });
    } catch {
      this.problem.set(this.t().shop.failed);
    }
  }

  /** Lets the reader leave once the shop is kept, or if they accept to lose what they changed. */
  async canLeave(): Promise<boolean> {
    const isKept = isSame(this.content(), this.before) && (this.chooser()?.canLeave() ?? true);
    return isKept || window.confirm(this.t().leaveUnsaved);
  }

  /** Puts something at the end of the list, where the reader has just typed it. */
  private put(ware: Ware): void {
    this.set({ wares: [...this.content().wares, ware] });
    this.replaced.set(null);
  }

  /** Finds something in the rules by its name, or takes it as it was written. */
  private wareNamed(name: string, quantity: number | null): Ware {
    const id = crypto.randomUUID();
    const code = this.language.code();
    const gear = this.hasRules() ? gearNamed(name, code) : null;
    if (gear) return wareOf(id, plainTruth(gear, code), { quantity });
    const wanted = plain(name);
    const magic = this.hasRules()
      ? this.magic.ready().find(({ names }) => names.some((one) => plain(one) === wanted))
      : undefined;
    if (!magic) return { id, name, hides: '', truth: null, price: null, quantity };
    const precision = { variant: magic.variants[0] ?? null, base: usualBase(magic) };
    const truth = truthOf(magic, precision, code, { seen: magic.name, revealed: true });
    return wareOf(id, truth, { hides: magic.hides, quantity });
  }

  /** Takes the list of the magic items out of the address. */
  private leaveChooser(): Promise<boolean> {
    return this.router.navigate([], {
      queryParams: { tab: null, name: null, item: null },
      queryParamsHandling: 'merge',
    });
  }

  /** Says why the shop was not kept. */
  private reasonOf(error: unknown): string {
    const words = this.t().shop;
    const { status = 0, error: body = null } = error instanceof HttpErrorResponse ? error : {};
    if (status === 409) return words.outdated;
    const why = (body as { message?: string } | null)?.message;
    return why === 'keeper-taken' ? words.keeperTaken : words.failed;
  }
}
