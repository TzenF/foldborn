import { DOCUMENT, Injectable, inject, signal } from '@angular/core';
import { CAMPAIGN_ID } from '@demo/addresses';
import { type Answer, Backend, type Method } from '@demo/backend';
import { type Keeper, MemoryKeeper } from '@demo/keeper';
import { readPieces } from '@demo/pictures';
import { typeOf } from '@rules/files';
import { pieceType } from '@rules/picture';
import { Language } from '../app/core/language';
import { storageOf } from '../app/core/storage';
import { BrowserKeeper, openDatabase } from './browser-keeper';

const TIPS = 'foldborn-demo-tips';

/** Where the demo lives in this browser: it answers in place of the server, and knows how to start over. */
@Injectable({ providedIn: 'root' })
export class DemoStore {
  /** The browser refuses to keep anything: what is changed is lost with the page. */
  readonly forgets = signal(false);
  readonly tipsHidden = signal(false);
  private readonly window = inject(DOCUMENT).defaultView!;
  private readonly storage = storageOf(this.window);
  private readonly language = inject(Language);
  private readonly opened = this.open(this.language.code());
  /** The addresses of the pictures, of the PDFs and of the pieces of a picture, once read. */
  private readonly files = new Map<string, string>();

  /** Remembers whether the tips were hidden. */
  constructor() {
    this.tipsHidden.set(this.storage?.getItem(TIPS) === 'hidden');
  }

  /** Answers a request, as the server would. */
  async call(method: Method, url: string, body: unknown): Promise<Answer> {
    const { backend, keeper } = await this.opened;
    const answer = await backend.call(method, url, body);
    await this.learn(keeper, answer.body, body instanceof Uint8Array);
    return answer;
  }

  /** Gives the address of a file: every answer that names one has already read it. */
  addressOf(id: string): string {
    return this.files.get(id) ?? '';
  }

  /** Hides the tips of the first turn for good. */
  hideTips(): void {
    this.tipsHidden.set(true);
    this.storage?.setItem(TIPS, 'hidden');
  }

  /** Erases what the visitor did, then opens the campaign as it was at the beginning. */
  async reset(): Promise<void> {
    const { keeper } = await this.opened;
    if (keeper instanceof BrowserKeeper) await keeper.forget();
    this.storage?.removeItem(TIPS);
    this.load(new URL(`campaigns/${CAMPAIGN_ID}`, this.window.document.baseURI));
  }

  /** Opens the same page again in another language: the campaign is written in both. */
  reopen(code: 'en' | 'fr'): void {
    const url = new URL(this.window.location.href);
    // Without any memory, only the address can carry the language.
    if (this.storage) url.searchParams.delete('lang');
    else url.searchParams.set('lang', code);
    this.load(url);
  }

  /** Loads a page of the demo from the start. */
  load(url: URL): void {
    const { location } = this.window;
    if (url.href === location.href) location.reload();
    else location.replace(url.href);
  }

  /** Finds what the visitor left here, or starts the campaign. */
  private async open(language: 'en' | 'fr'): Promise<{ backend: Backend; keeper: Keeper }> {
    const begin = async () => (await import('@demo/lighthouse')).lighthouse(language);
    let keeper: Keeper;
    try {
      keeper = new BrowserKeeper(await openDatabase(), language, begin);
      await keeper.use(() => ({ keep: true })); // some browsers open a database, then refuse to write in it
    } catch {
      this.forgets.set(true);
      keeper = new MemoryKeeper(await begin());
    }
    return { backend: new Backend(keeper), keeper };
  }

  /** Reads the files that an answer names for the first time: the pages expect to have their address at once. */
  private async learn(keeper: Keeper, body: unknown, isNewFile: boolean): Promise<void> {
    const named = JSON.stringify(body).matchAll(/"(?:imageId|pdfId)":"([^"]+)"/g);
    const ids = [...named].map(([, id]) => id!);
    if (isNewFile && (body as { id?: string }).id) ids.push((body as { id: string }).id);
    for (const id of new Set(ids)) {
      if (this.files.has(id)) continue;
      const content = await keeper.file(id);
      const type = content && typeOf(content);
      if (type)
        this.files.set(id, URL.createObjectURL(new Blob([new Uint8Array(content)], { type })));
    }
    for (const [, id] of JSON.stringify(body).matchAll(/"picture":\{"id":"([^"]+)"/g))
      await this.learnPicture(keeper, id!);
  }

  /** Reads the picture of a map, piece by piece. */
  private async learnPicture(keeper: Keeper, id: string): Promise<void> {
    if (this.files.has(id)) return;
    const content = await keeper.file(id);
    if (!content) return;
    this.files.set(id, '');
    for (const [name, piece] of Object.entries(readPieces(content))) {
      const bytes = Uint8Array.from(atob(piece), (letter) => letter.charCodeAt(0));
      const blob = new Blob([bytes], { type: pieceType(piece) ?? '' });
      this.files.set(`${id}/${name}`, URL.createObjectURL(blob));
    }
  }
}
