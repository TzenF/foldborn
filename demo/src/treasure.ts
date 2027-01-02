import {
  type Coins,
  MAX_LOOT,
  type Loot,
  type NewLoot,
  type Treasure,
  addCoins,
  areAlike,
  hasCoins,
  heldIn,
  itemOf,
  lineOf,
  opposite,
  pay,
  recount,
  shareOut,
} from '../../rules/src/loot.ts';
import { MAX_LINES, type Sheet, completeSheet } from '../../rules/src/sheet.ts';
import { renamed, reveal } from '../../rules/src/truth.ts';
import {
  type Data,
  Refusal,
  type StoredCampaign,
  type StoredCreature,
  type StoredLoot,
  campaignOf,
  known,
  touch,
} from './data.ts';

/** Reads what the group of a campaign found, and its purse. What is used up, or no longer on a sheet, is left out. */
export function treasureOf(data: Data, campaignId: string): Treasure {
  const loot = data.loot.flatMap((one): Loot[] => {
    const { line: _, campaignId: from, ...found } = one;
    if (from !== campaignId || !one.quantity) return [];
    if (!one.heroId) return [found];
    const carrier = data.creatures.find(({ id, deletedAt }) => id === one.heroId && !deletedAt);
    const held = carrier && carrier.sheet.items[lineOf(carrier.sheet, one)];
    return held ? [{ ...found, ...heldIn(held) }] : [];
  });
  return { loot, purse: data.campaigns.find(({ id }) => id === campaignId)!.purse };
}

/** Remembers that the campaign was worked on, and answers all its treasure. */
function done(data: Data, campaignId: string): Treasure {
  touch(data, campaignId);
  return treasureOf(data, campaignId);
}

/** Finds something found, in a campaign that is not in the trash. */
function lootOf(data: Data, id: string): StoredLoot {
  const loot = known(data.loot.find((one) => one.id === id));
  campaignOf(data, loot.campaignId);
  return loot;
}

/** Finds a player's character of a campaign, who is not in the trash. */
export function heroOf(data: Data, campaignId: string, id: string | null): StoredCreature {
  return known(heroesOf(data, campaignId).find((hero) => hero.id === id));
}

/** Lists the players' characters of a campaign. */
function heroesOf(data: Data, campaignId: string): StoredCreature[] {
  return data.creatures.filter(
    (one) => one.campaignId === campaignId && one.side === 'hero' && !one.deletedAt,
  );
}

/** Writes a sheet; its new version tells an old window that it is outdated. */
export function writeSheet(hero: StoredCreature, sheet: Sheet): void {
  hero.sheet = completeSheet(sheet);
  hero.version += 1;
}

/** Forgets something found. */
function drop(data: Data, id: string): void {
  data.loot = data.loot.filter((one) => one.id !== id);
}

/** Notes something the group found. A chapter of another campaign is forgotten. */
export function addLoot(data: Data, campaignId: string, loot: NewLoot): Treasure {
  campaignOf(data, campaignId);
  if (data.loot.filter((one) => one.campaignId === campaignId).length >= MAX_LOOT)
    throw new Refusal(400, 'full');
  const isHere = data.chapters.some(
    (one) => one.id === loot.chapterId && one.campaignId === campaignId,
  );
  data.loot.push({
    truth: null,
    ...loot,
    chapterId: isHere ? loot.chapterId : null,
    id: crypto.randomUUID(),
    campaignId,
    heroId: null,
    line: null,
  });
  return done(data, campaignId);
}

/** Corrects something that nobody carries yet. */
export function writeLoot(
  data: Data,
  id: string,
  { name, hides }: Pick<Loot, 'name' | 'hides'>,
): Treasure {
  const loot = lootOf(data, id);
  known(loot.heroId ? undefined : loot);
  Object.assign(loot, renamed(loot, name), { hides });
  return done(data, loot.campaignId);
}

/** Gives the players the real name of something, or hides it again: on the sheet when someone carries it. */
export function revealLoot(data: Data, id: string, revealed: boolean): Treasure {
  const loot = lootOf(data, id);
  if (!loot.heroId) {
    known(loot.truth ?? undefined);
    Object.assign(loot, reveal(loot, revealed));
    return done(data, loot.campaignId);
  }
  const carrier = heroOf(data, loot.campaignId, loot.heroId);
  const { items } = carrier.sheet;
  const at = lineOf(carrier.sheet, loot);
  const line = known(items[at]?.truth ? items[at] : undefined);
  writeSheet(carrier, {
    ...carrier.sheet,
    items: items.map((one, place) => (place === at ? reveal(line, revealed) : one)),
  });
  return done(data, loot.campaignId);
}

/** Changes how many there are, on the sheet when someone carries it. Only the last thing used up is remembered. */
export function countLoot(data: Data, id: string, quantity: number): Treasure {
  const loot = lootOf(data, id);
  const { campaignId } = loot;
  let line: StoredLoot['line'] = null;
  if (loot.heroId) {
    const carrier = heroOf(data, campaignId, loot.heroId);
    const { sheet } = carrier;
    const at = loot.quantity ? lineOf(sheet, loot) : -1;
    if (at >= 0) {
      if (!quantity) line = sheet.items[at]!;
      writeSheet(carrier, recount(sheet, at, id, quantity));
    } else {
      const back = known((quantity && loot.line) || undefined);
      if (sheet.items.length >= MAX_LINES) throw new Refusal(400, 'full');
      const items = [...sheet.items, { ...back, quantity, lootId: id }];
      writeSheet(carrier, { ...sheet, items });
    }
  }
  Object.assign(loot, { quantity, line });
  if (!quantity)
    data.loot = data.loot.filter(
      (one) => one.campaignId !== campaignId || one.id === id || one.quantity,
    );
  return done(data, campaignId);
}

/** Puts some of a thing on the sheet of a character, with those they already received; the others wait. */
export function giveLoot(data: Data, id: string, heroId: string, quantity: number): Treasure {
  const loot = lootOf(data, id);
  const { campaignId } = loot;
  const hero = heroOf(data, campaignId, heroId);
  if (loot.heroId || !loot.quantity) known(undefined);
  const { sheet } = hero;
  const count = Math.min(quantity, loot.quantity);
  const left = loot.quantity - count;

  for (const same of data.loot.filter((one) => one.heroId === heroId)) {
    const at = lineOf(sheet, same);
    const line = sheet.items[at];
    if (!line || !areAlike(heldIn(line), { ...loot, quantity: count })) continue;
    writeSheet(hero, recount(sheet, at, same.id, heldIn(line).quantity + count));
    if (left) loot.quantity = left;
    else drop(data, id);
    return done(data, campaignId);
  }

  if (sheet.items.length >= MAX_LINES) throw new Refusal(400, 'full');
  let given = loot;
  if (left) {
    given = { ...loot, id: crypto.randomUUID(), quantity: count, line: null };
    data.loot.push(given);
    loot.quantity = left;
  }
  given.heroId = heroId;
  writeSheet(hero, { ...sheet, items: [...sheet.items, itemOf(given, count)] });
  return done(data, campaignId);
}

/** Takes a thing back from the sheet of who carries it, all of it, with those that still wait. */
export function takeLootBack(data: Data, id: string): Treasure {
  const loot = lootOf(data, id);
  const { campaignId } = loot;
  const carrier = heroOf(data, campaignId, loot.heroId);
  const at = lineOf(carrier.sheet, loot);
  const held = heldIn(known(carrier.sheet.items[at]));
  writeSheet(carrier, recount(carrier.sheet, at, id, 0));
  const back = { ...held, name: held.name || loot.name, quantity: Math.max(1, held.quantity) };
  const same = data.loot.find(
    (one) =>
      one.campaignId === campaignId && !one.heroId && one.quantity > 0 && areAlike(one, back),
  );
  if (same) {
    same.quantity += back.quantity;
    drop(data, id);
  } else Object.assign(loot, back, { heroId: null });
  return done(data, campaignId);
}

/** Adds coins to the purse, or takes some out when they are negative. */
export function fillPurse(data: Data, campaignId: string, more: Coins): Treasure {
  const campaign = campaignOf(data, campaignId);
  campaign.purse = { coins: addCoins(campaign.purse.coins, more), share: null };
  return done(data, campaignId);
}

/** Moves the same coins to several sheets, or from them, and gives what the purse then holds. */
function payAll(campaign: StoredCampaign, heroes: readonly StoredCreature[], each: Coins): Coins {
  let { coins } = campaign.purse;
  for (const hero of heroes) {
    const paid = pay(hero.sheet, each);
    coins = addCoins(coins, opposite(paid.moved));
    writeSheet(hero, paid.sheet);
  }
  return coins;
}

/** Shares the purse between every player's character; what cannot be shared stays in it. */
export function sharePurse(data: Data, campaignId: string): Treasure {
  const campaign = campaignOf(data, campaignId);
  const heroes = heroesOf(data, campaignId);
  const { each } = shareOut(campaign.purse.coins, heroes.length);
  if (!hasCoins(each)) throw new Refusal(400, 'nothing-to-share');
  const coins = payAll(campaign, heroes, each);
  campaign.purse = { coins, share: { coins: each, heroIds: heroes.map(({ id }) => id) } };
  return done(data, campaignId);
}

/** Undoes the last share: the coins that the characters still have come back to the purse. */
export function undoShare(data: Data, campaignId: string): Treasure {
  const campaign = campaignOf(data, campaignId);
  const share = known(campaign.purse.share ?? undefined);
  const heroes = heroesOf(data, campaignId).filter(({ id }) => share.heroIds.includes(id));
  campaign.purse = { coins: payAll(campaign, heroes, opposite(share.coins)), share: null };
  return done(data, campaignId);
}
