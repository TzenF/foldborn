import type { Creature } from '../../rules/src/campaign.ts';
import type { Loot } from '../../rules/src/loot.ts';
import {
  type Hands,
  MAX_SHOPS,
  type Purchase,
  type Sale,
  type Shop,
  type ShopContent,
  type Trade,
  buy,
  sell,
  undoBuy,
  undoSell,
} from '../../rules/src/market.ts';
import {
  type Data,
  Refusal,
  type StoredLoot,
  type StoredShop,
  campaignOf,
  checkVersion,
  findIn,
  known,
  touch,
} from './data.ts';
import { heroOf, writeSheet } from './treasure.ts';

/** Finds who keeps a shop, unless they are in the trash. */
export function keeperOf(data: Data, { keeperId }: Pick<Shop, 'keeperId'>): Creature | null {
  const keeper = data.creatures.find(({ id, deletedAt }) => id === keeperId && !deletedAt);
  return keeper ? { ...keeper, pdfName: null } : null;
}

/** Writes a shop as the pages receive it. */
export function readShop(data: Data, shop: StoredShop): Shop {
  const { id, version, name, wares } = shop;
  return { id, version, name, keeperId: keeperOf(data, shop)?.id ?? null, wares };
}

/** Refuses a keeper from elsewhere, or who keeps another shop. */
function checkKeeper(data: Data, campaignId: string, keeperId: string | null, id?: string): void {
  if (!keeperId) return;
  if (!data.creatures.some((one) => one.id === keeperId && one.campaignId === campaignId))
    throw new Refusal(400, 'This file is not from this campaign');
  if (data.shops.some((one) => one.keeperId === keeperId && one.id !== id && !one.deletedAt))
    throw new Refusal(400, 'keeper-taken');
}

/** Opens a shop in a campaign. */
export function addShop(data: Data, campaignId: string, content: ShopContent): Shop {
  campaignOf(data, campaignId);
  if (data.shops.filter((one) => one.campaignId === campaignId).length >= MAX_SHOPS)
    throw new Refusal(400, 'full');
  checkKeeper(data, campaignId, content.keeperId);
  const shop = { ...content, id: crypto.randomUUID(), campaignId, version: 1, deletedAt: null };
  data.shops.push(shop);
  touch(data, campaignId);
  return readShop(data, shop);
}

/** Saves what the reader wrote about a shop. */
export function saveShop(data: Data, id: string, version: number, content: ShopContent) {
  const shop = findIn(data, data.shops, id);
  checkVersion(shop, version);
  checkKeeper(data, shop.campaignId, content.keeperId, id);
  Object.assign(shop, content, { version: version + 1 });
  touch(data, shop.campaignId);
  return { version: version + 1 };
}

/** Someone who keeps another shop since then cannot keep this one too. */
export function freeKeeper(data: Data, id: string): void {
  const shop = data.shops.find((one) => one.id === id);
  const other = data.shops.find(
    (one) => one.id !== id && one.keeperId === shop?.keeperId && !one.deletedAt,
  );
  if (shop && other) shop.keeperId = null;
}

/** Reads the money and the sheet that a trade changes. */
function handsOf(data: Data, campaignId: string, heroId: string | null): Hands {
  const { purse } = campaignOf(data, campaignId);
  return { purse: purse.coins, sheet: heroId ? heroOf(data, campaignId, heroId).sheet : null };
}

/** Writes the money and the sheet after a trade, and remembers it until the next one. */
function write(
  data: Data,
  campaignId: string,
  heroId: string | null,
  hands: Hands,
  last: Trade | null,
): string {
  const campaign = campaignOf(data, campaignId);
  if (hands.purse !== campaign.purse.coins) campaign.purse = { coins: hands.purse, share: null };
  const hero = heroId && heroOf(data, campaignId, heroId);
  if (hero && hands.sheet && hands.sheet !== hero.sheet) writeSheet(hero, hands.sheet);
  campaign.trade = last;
  touch(data, campaignId);
  return campaignId;
}

/** Changes what a shop has left; its new version tells an old window that it is outdated. */
function restock(shop: StoredShop, { wares }: Pick<Shop, 'wares'>): void {
  Object.assign(shop, { wares, version: shop.version + 1 });
}

/** Gives what a trade did, or answers why it was refused. */
function done<T extends object>(result: T | string): T {
  if (result === 'missing') return known<T>(undefined);
  if (typeof result === 'string') throw new Refusal(400, result);
  return result;
}

/** Buys something in a shop for a character; gives the campaign where it happened. */
export function buyWare(data: Data, shopId: string, purchase: Purchase): string {
  const shop = findIn(data, data.shops, shopId);
  const { campaignId } = shop;
  const hands = handsOf(data, campaignId, purchase.heroId);
  const bought = done(buy(readShop(data, shop), { ...hands, sheet: hands.sheet! }, purchase));
  restock(shop, bought.shop);
  return write(data, campaignId, purchase.heroId, bought.hands, bought.trade);
}

/** Writes something found as the pages receive it. */
function plainLoot({ line: _, campaignId: __, ...loot }: StoredLoot): Loot {
  return loot;
}

/** Sells to a shop something that a character carries, or that nobody does. */
export function sellThing(data: Data, shopId: string, sale: Omit<Sale, 'shopId'>): string {
  const { campaignId } = findIn(data, data.shops, shopId);
  const waiting = data.loot.find(
    (one) => one.id === sale.lootId && one.campaignId === campaignId && !one.heroId,
  );
  const hands = handsOf(data, campaignId, sale.heroId);
  const sold = done(sell(hands, { ...sale, shopId }, waiting ? plainLoot(waiting) : null));
  if (waiting && sold.loot) Object.assign(waiting, { quantity: sold.loot.quantity, line: null });
  return write(data, campaignId, sale.heroId, sold.hands, sold.trade);
}

/** Undoes the last thing bought or sold: the money, the thing and the shop are as before. */
export function undoTrade(data: Data, campaignId: string): string {
  const last = known(campaignOf(data, campaignId).trade ?? undefined);
  const hands = handsOf(data, campaignId, last.heroId);
  if (last.kind === 'sell') {
    const after = done(undoSell(hands, last));
    const { loot } = last;
    const same = data.loot.find((one) => one.id === loot?.id && !one.heroId);
    if (same && loot) same.quantity += loot.quantity;
    else if (loot) data.loot.push({ ...loot, id: crypto.randomUUID(), campaignId, line: null });
    return write(data, campaignId, last.heroId, after, null);
  }
  const shop = data.shops.find(({ id }) => id === last.shopId);
  const undone = undoBuy(shop ? readShop(data, shop) : null, hands, last);
  if (shop && undone.shop) restock(shop, undone.shop);
  return write(data, campaignId, last.heroId, undone.hands, null);
}
