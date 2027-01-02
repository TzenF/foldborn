import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { Cell } from '@rules/board';
import type {
  Backup,
  Campaign,
  CampaignContent,
  CampaignSummary,
  CombatMap,
  Creature,
  CreatureContent,
  HeroSave,
  NewCreature,
  NewMap,
  RestSave,
  TrashItem,
  TrashKind,
} from '@rules/campaign';
import type { NewChoice, OwnChoice } from '@rules/choices';
import type { Extras } from '@rules/clues';
import type { Handout, NewHandout, Showing, ToShow } from '@rules/handouts';
import type { Noted } from '@rules/cast';
import type { Invitation, TableView } from '@rules/invitation';
import type { Coins, NewLoot, Treasure } from '@rules/loot';
import type { MapState } from '@rules/map-state';
import type { Purchase, Sale, Shop, ShopContent } from '@rules/market';
import type { NameChoice } from '@rules/names';
import { type NewPicture, type Picture, pieceOf } from '@rules/picture';
import type { PlayersView } from '@rules/players-view';
import type { ChapterContent, NewChapter } from '@rules/story';
import { type Observable, firstValueFrom, timeout } from 'rxjs';

export interface Versioned {
  readonly version: number;
}

/** When the Wi-Fi drops, a request can wait for minutes: after this long, the player is told. */
const PATIENCE = 2_500;

let addressOf = (id: string) => `/api/files/${id}`;
let addressOfPiece = (pictureId: string, piece: string) => `/api/pictures/${pictureId}/${piece}`;

/** Gives the address of a picture or a PDF kept in the database. */
export function fileUrl(id: string): string {
  return addressOf(id);
}

/** Gives the address of what a picture shows on one cell of a map. */
export function pieceUrl(picture: Picture, cell: Cell): string {
  return addressOfPiece(picture.id, pieceOf(picture, cell));
}

/** Says where the files and the pieces of the pictures are when no server gives them. */
export function findFilesWith(
  address: (id: string) => string,
  piece: (pictureId: string, piece: string) => string,
): void {
  addressOf = address;
  addressOfPiece = piece;
}

/** Talks to the server. No other file knows an address of the API. */
@Injectable({ providedIn: 'root' })
export class Api {
  private readonly http = inject(HttpClient);

  /** Lists the campaigns, the latest played first. */
  campaigns(): Promise<CampaignSummary[]> {
    return firstValueFrom(this.http.get<CampaignSummary[]>('/api/campaigns'));
  }

  /** Reads a campaign with its maps, its creatures and its chapters. */
  campaign(id: string): Promise<Campaign> {
    return firstValueFrom(this.http.get<Campaign>(`/api/campaigns/${id}`));
  }

  /** Creates a campaign, without its picture: that one needs a campaign to belong to. */
  addCampaign(content: CampaignContent): Promise<Versioned & { id: string }> {
    const body = { ...this.campaignBody(content), imageId: null, useImage: false };
    return firstValueFrom(this.http.post<Versioned & { id: string }>('/api/campaigns', body));
  }

  /** Saves what the reader wrote about a campaign. */
  saveCampaign(id: string, version: number, content: CampaignContent): Promise<Versioned> {
    return this.put(`/api/campaigns/${id}`, { version, ...this.campaignBody(content) });
  }

  /** Remembers what an invented state changes. */
  writeStateText(
    campaignId: string,
    name: string,
    text: string,
  ): Promise<Pick<Campaign, 'stateTexts'>> {
    return this.put(`/api/campaigns/${campaignId}/states`, { name, text });
  }

  /** Chooses where the names of a campaign come from. */
  chooseNames(campaignId: string, choice: NameChoice): Promise<Pick<Campaign, 'names'>> {
    return this.put(`/api/campaigns/${campaignId}/names`, choice);
  }

  /** Keeps something the reader invented to choose from, for every campaign. */
  addChoice(choice: NewChoice): Promise<OwnChoice> {
    return firstValueFrom(this.http.post<OwnChoice>('/api/choices', choice));
  }

  /** Corrects something the reader invented. */
  writeChoice(id: string, choice: NewChoice): Promise<OwnChoice> {
    return this.put(`/api/choices/${id}`, choice);
  }

  /** Deletes something the reader invented; the sheets keep what they have. */
  dropChoice(id: string): Promise<unknown> {
    return firstValueFrom(this.http.delete(`/api/choices/${id}`));
  }

  /** Chooses what a campaign does not offer. */
  hideChoices(campaignId: string, hidden: readonly string[]): Promise<Pick<Campaign, 'hidden'>> {
    return this.put(`/api/campaigns/${campaignId}/hidden`, { hidden });
  }

  /** Adds someone to a campaign and to one of its chapters, which then has a new version. */
  addToChapter(
    chapterId: string,
    creature: NewCreature,
  ): Promise<Versioned & { creature: Creature }> {
    return firstValueFrom(
      this.http.post<Versioned & { creature: Creature }>(
        `/api/chapters/${chapterId}/creatures`,
        creature,
      ),
    );
  }

  /** Notes something the group found. */
  addLoot(campaignId: string, loot: NewLoot): Promise<Treasure> {
    return firstValueFrom(this.http.post<Treasure>(`/api/campaigns/${campaignId}/loot`, loot));
  }

  /** Corrects something the group found. */
  writeLoot(id: string, { name, hides }: Pick<NewLoot, 'name' | 'hides'>): Promise<Treasure> {
    return this.put(`/api/loot/${id}`, { name, hides });
  }

  /** Changes how many there are of something the group found; none takes it out of the loot. */
  countLoot(id: string, quantity: number): Promise<Treasure> {
    return this.put(`/api/loot/${id}/quantity`, { quantity });
  }

  /** Puts some of a thing on the sheet of a character. */
  giveLoot(id: string, heroId: string, quantity: number): Promise<Treasure> {
    return this.put(`/api/loot/${id}/hero`, { heroId, quantity });
  }

  /** Takes a thing back from the sheet of who carries it. */
  takeLootBack(id: string): Promise<Treasure> {
    return firstValueFrom(this.http.delete<Treasure>(`/api/loot/${id}/hero`));
  }

  /** Gives the players the real name of something, in the loot and on the sheet of who carries it, or hides it again. */
  revealLoot(id: string, revealed: boolean): Promise<Treasure> {
    return this.put(`/api/loot/${id}/revealed`, { revealed });
  }

  /** Adds a shop to a campaign. */
  addShop(campaignId: string, shop: ShopContent): Promise<Shop> {
    return firstValueFrom(this.http.post<Shop>(`/api/campaigns/${campaignId}/shops`, shop));
  }

  /** Saves what the reader changed in a shop. */
  saveShop(id: string, version: number, content: ShopContent): Promise<Versioned> {
    const { name, keeperId, wares } = content;
    return this.put(`/api/shops/${id}`, { version, name, keeperId, wares });
  }

  /** Buys something from a shop: the purse, the sheet and the shop change together. */
  buy(shopId: string, purchase: Purchase): Promise<Campaign> {
    return firstValueFrom(this.http.post<Campaign>(`/api/shops/${shopId}/buy`, purchase));
  }

  /** Sells something to a shop. */
  sell({ shopId, ...sale }: Sale): Promise<Campaign> {
    return firstValueFrom(this.http.post<Campaign>(`/api/shops/${shopId}/sell`, sale));
  }

  /** Undoes the last thing bought or sold. */
  undoTrade(campaignId: string): Promise<Campaign> {
    return firstValueFrom(this.http.delete<Campaign>(`/api/campaigns/${campaignId}/trade`));
  }

  /** Adds coins to the purse of the group, or takes some out when they are negative. */
  fillPurse(campaignId: string, coins: Coins): Promise<Treasure> {
    return firstValueFrom(
      this.http.post<Treasure>(`/api/campaigns/${campaignId}/purse`, { coins }),
    );
  }

  /** Shares the purse between the players' characters. */
  sharePurse(campaignId: string): Promise<Treasure> {
    return firstValueFrom(this.http.post<Treasure>(`/api/campaigns/${campaignId}/share`, null));
  }

  /** Undoes the last share. */
  undoShare(campaignId: string): Promise<Treasure> {
    return firstValueFrom(this.http.delete<Treasure>(`/api/campaigns/${campaignId}/share`));
  }

  /** Adds a map to a campaign: a model, a copy or just a ground. */
  addMap(campaignId: string, map: NewMap): Promise<CombatMap> {
    return firstValueFrom(this.http.post<CombatMap>(`/api/campaigns/${campaignId}/maps`, map));
  }

  /** Adds a map drawn on a picture, already cut in one piece per cell. */
  addPicture(campaignId: string, picture: NewPicture): Promise<CombatMap> {
    return firstValueFrom(
      this.http.post<CombatMap>(`/api/campaigns/${campaignId}/maps/picture`, picture),
    );
  }

  /** Changes the name of a map. */
  renameMap(id: string, name: string): Promise<{ name: string }> {
    return this.put(`/api/maps/${id}/name`, { name });
  }

  /** Saves the whole state of a map, and what a fight changed on the sheets of the players. */
  saveMap(
    id: string,
    version: number,
    { ground, things, pawns, marks, fight, fog }: MapState,
    heroes: readonly HeroSave[] = [],
  ): Promise<Versioned> {
    const body = { version, ground, things, pawns, marks, fight, fog, heroes };
    return this.put(`/api/maps/${id}/state`, body);
  }

  /** Writes what a rest changes on several sheets, or what undoes it: all of it, or nothing. */
  rest(
    campaignId: string,
    heroes: readonly RestSave[],
  ): Promise<{ heroes: readonly (Versioned & { id: string })[] }> {
    return this.put(`/api/campaigns/${campaignId}/rest`, { heroes });
  }

  /** Reads what the players may see of a map. */
  playersView(mapId: string): Promise<PlayersView> {
    return firstValueFrom(this.http.get<PlayersView>(`/api/maps/${mapId}/players`));
  }

  /** Reads what the second window of this computer shows, about its own map. */
  window(mapId: string): Promise<TableView> {
    return firstValueFrom(this.http.get<TableView>(`/api/maps/${mapId}/window`));
  }

  /** Tells whether the players are invited, who follows, and what they see in place of the map. */
  invitation(): Promise<{ invitation: Invitation | null; showing: Showing }> {
    return firstValueFrom(
      this.http.get<{ invitation: Invitation | null; showing: Showing }>('/api/invitation'),
    );
  }

  /** Shows a picture, a letter or a shop on every screen, in place of the map. */
  show(what: ToShow): Promise<Showing> {
    return this.put('/api/showing', what);
  }

  /** Takes it off the screens. */
  withdraw(): Promise<Showing> {
    return firstValueFrom(this.http.delete<Showing>('/api/showing'));
  }

  /** Lets the other devices in, with a map on the table, shown or not yet. */
  invite(mapId: string, hidden: boolean): Promise<Invitation> {
    return this.put('/api/invitation', { mapId, hidden });
  }

  /** Changes the map on the table, or hides it. */
  putOnTable(mapId: string, hidden: boolean): Promise<Invitation> {
    return this.put('/api/invitation/table', { mapId, hidden });
  }

  /** Sends every other device away. */
  disconnect(): Promise<unknown> {
    return this.done(this.http.delete('/api/invitation'));
  }

  /** Gives the code of the table, from the device of a player. The browser then keeps what lets it in. */
  joinTable(code: string): Promise<unknown> {
    return firstValueFrom(this.http.post('/api/table/join', { code }).pipe(timeout(PATIENCE)));
  }

  /** Reads what is on the table, from the device of a player. */
  table(): Promise<TableView> {
    return firstValueFrom(this.http.get<TableView>('/api/table').pipe(timeout(PATIENCE)));
  }

  /** Copies the whole database into a file. */
  makeBackup(): Promise<Backup> {
    return firstValueFrom(this.http.post<Backup>('/api/backups', null));
  }

  /** Adds a character or an enemy to a campaign. */
  addCreature(
    campaignId: string,
    { side, name, figure, imageId, sheet }: NewCreature,
  ): Promise<Creature> {
    const body = { side, name, figure, imageId, sheet };
    return firstValueFrom(this.http.post<Creature>(`/api/campaigns/${campaignId}/creatures`, body));
  }

  /** Saves a creature with its whole sheet. */
  saveCreature(id: string, version: number, content: CreatureContent): Promise<Versioned> {
    const { name, player, figure, color, imageId, pdfId, sheet } = content;
    const body = { version, name, player, figure, color, imageId, pdfId, sheet };
    return this.put(`/api/creatures/${id}`, body);
  }

  /** Adds a note about a creature, under a day. */
  addNote(id: string, day: string, text: string): Promise<Noted> {
    return firstValueFrom(this.http.post<Noted>(`/api/creatures/${id}/notes`, { day, text }));
  }

  /** Adds chapters to a campaign, all of them or none. */
  addChapters(campaignId: string, chapters: readonly NewChapter[]): Promise<unknown> {
    return this.done(this.http.post(`/api/campaigns/${campaignId}/chapters`, { chapters }));
  }

  /** Saves a chapter. */
  saveChapter(id: string, version: number, content: ChapterContent): Promise<Versioned> {
    const { name, passages, mapIds, creatureIds, dates, summary, question, choices, ending } =
      content;
    const story = {
      name,
      passages,
      mapIds,
      creatureIds,
      dates,
      summary,
      question,
      choices,
      ending,
    };
    const body = { version, ...story };
    return this.put(`/api/chapters/${id}`, body);
  }

  /** Writes a clue in a chapter. */
  addClue(chapterId: string, text: string): Promise<Extras> {
    return firstValueFrom(this.http.post<Extras>(`/api/chapters/${chapterId}/clues`, { text }));
  }

  /** Writes a clue again. */
  writeClue(id: string, text: string): Promise<Extras> {
    return this.put(`/api/clues/${id}`, { text });
  }

  /** Remembers whether the players found a clue, and in which chapter. */
  findClue(id: string, found: boolean, foundIn: string | null): Promise<Extras> {
    return this.put(`/api/clues/${id}/found`, { found, foundIn });
  }

  /** Takes a clue away. */
  dropClue(id: string): Promise<Extras> {
    return firstValueFrom(this.http.delete<Extras>(`/api/clues/${id}`));
  }

  /** Adds a picture or a letter to a chapter. */
  addHandout(chapterId: string, handout: NewHandout): Promise<Extras> {
    return firstValueFrom(this.http.post<Extras>(`/api/chapters/${chapterId}/handouts`, handout));
  }

  /** Changes the name of a picture or a letter, and the text of a letter. */
  writeHandout({ id, name, text }: Pick<Handout, 'id' | 'name' | 'text'>): Promise<Extras> {
    return this.put(`/api/handouts/${id}`, { name, text });
  }

  /** Takes a picture or a letter away. */
  dropHandout(id: string): Promise<Extras> {
    return firstValueFrom(this.http.delete<Extras>(`/api/handouts/${id}`));
  }

  /** Keeps a picture or a PDF with a campaign. */
  addFile(campaignId: string, content: Blob, name: string): Promise<{ id: string }> {
    return firstValueFrom(
      this.http.post<{ id: string }>(`/api/campaigns/${campaignId}/files`, content, {
        params: { name },
        headers: { 'content-type': 'application/octet-stream' },
      }),
    );
  }

  /** Lists what was thrown away and can still come back. */
  trash(): Promise<TrashItem[]> {
    return firstValueFrom(this.http.get<TrashItem[]>('/api/trash'));
  }

  /** Puts something in the trash. */
  throwAway(kind: TrashKind, id: string): Promise<unknown> {
    return this.done(this.http.delete(`/api/${kind}/${id}`));
  }

  /** Takes something out of the trash. */
  restore(kind: TrashKind, id: string): Promise<unknown> {
    return this.done(this.http.post(`/api/trash/${kind}/${id}/restore`, null));
  }

  /** Keeps only what a campaign's own page can change. */
  private campaignBody(content: CampaignContent): CampaignContent {
    const { name, universe, world, imageId, useImage, ready } = content;
    return { name, universe, world, imageId, useImage, ready };
  }

  /** Replaces something on the server. */
  private put<T>(url: string, body: object): Promise<T> {
    return firstValueFrom(this.http.put<T>(url, body));
  }

  /** Waits for a request whose answer says nothing more. */
  private done(request: Observable<unknown>): Promise<unknown> {
    return firstValueFrom(request);
  }
}
