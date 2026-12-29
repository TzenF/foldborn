import { HttpErrorResponse } from '@angular/common/http';
import {
  Component,
  DOCUMENT,
  DestroyRef,
  computed,
  inject,
  linkedSignal,
  signal,
} from '@angular/core';
import { type TableView, isCode } from '@rules/invitation';
import { Api } from '../../core/api';
import { Language } from '../../core/language';
import { nameTab } from '../../core/tab-title';
import { SeenHandoutView } from '../../shared/seen-handout';
import { pictureOf } from '../../shared/worlds';
import { Keypad } from './keypad';
import { Lost } from './lost';
import { Scene } from './scene';
import { mapBehind } from './behind';

/** How often a screen asks what is new, and how many failures in a row it accepts before saying so. */
const DELAY = 400;
const PATIENCE = 4;

/**
 * The page of a player, on their own device: the code if it is needed, then whatever is on the table. It asks for
 * nothing else, and changes nothing in the game.
 */
@Component({
  selector: 'app-root',
  imports: [Keypad, Lost, Scene, SeenHandoutView],
  template: `
    @if (step() === 'code') {
      <app-keypad [problem]="problem()" [busy]="isTrying()" (entered)="join($event)" />
    } @else if (step() === 'over') {
      <section class="words" data-testid="over">
        <img src="die.svg" alt="" />
        <h1>{{ t().table.over }}</h1>
        <p>{{ t().table.overHelp }}</p>
        <button type="button" class="button" data-testid="new-code" (click)="step.set('code')">
          {{ t().table.newCode }}
        </button>
      </section>
    } @else {
      @if (map(); as view) {
        <app-scene [view]="view" [free]="true" [attr.inert]="handout() ? '' : null" />
      }
      @if (handout(); as handout) {
        <app-seen-handout class="cover" [handout]="handout" />
      } @else if (map()) {
        <!-- The map alone. -->
      } @else if (campaign(); as campaign) {
        <section class="waiting" data-testid="landscape">
          <img [src]="picture()" alt="" />
          <div class="words">
            <h1>{{ campaign.name }}</h1>
            <p>{{ t().table.arrives }}</p>
          </div>
        </section>
      } @else if (!isLost()) {
        <p class="words" role="status">{{ t().table.arriving }}</p>
      }
      @if (isLost()) {
        <app-lost [hasPicture]="!!table()" />
      }
    }
  `,
  styleUrl: './guest.scss',
  host: { '[attr.data-world]': 'map()?.world ?? campaign()?.world' },
})
export class Guest {
  protected readonly t = inject(Language).texts;
  protected readonly step = signal<'table' | 'code' | 'over'>('table');
  protected readonly table = signal<TableView | null>(null);
  protected readonly map = linkedSignal({ source: this.table, computation: mapBehind });
  protected readonly handout = computed(() => {
    const table = this.table();
    return table?.kind === 'handout' ? table.handout : null;
  });
  protected readonly campaign = computed(() => {
    const table = this.table();
    return table?.kind === 'waiting' ? table.campaign : null;
  });
  protected readonly picture = computed(() => pictureOf(this.campaign()!));
  protected readonly isTrying = signal(false);
  private readonly refusal = signal<'wrongCode' | 'waitMinute' | 'neverFound' | null>(null);
  protected readonly problem = computed(() => {
    const refusal = this.refusal();
    return refusal ? this.t().table[refusal] : '';
  });
  private readonly failures = signal(0);
  protected readonly isLost = computed(() => this.failures() >= PATIENCE);
  private readonly api = inject(Api);
  private timer: ReturnType<typeof setTimeout> | undefined;
  private isClosed = false;
  private last = '';

  /** Uses the code of the QR code when the address holds one, then follows the table. */
  constructor() {
    nameTab(() => this.t().pages.tabs.table);
    const window = inject(DOCUMENT).defaultView!;
    const code = window.location.pathname.slice(1);
    if (isCode(code)) {
      window.history.replaceState(null, '', '/');
      void this.join(code);
    } else void this.follow();
    inject(DestroyRef).onDestroy(() => {
      this.isClosed = true;
      clearTimeout(this.timer);
    });
  }

  /** Tries a code, then follows the table. */
  protected async join(code: string): Promise<void> {
    this.isTrying.set(true);
    this.refusal.set(null);
    try {
      await this.api.joinTable(code);
      this.step.set('table');
      void this.follow();
    } catch (error) {
      const status = error instanceof HttpErrorResponse ? error.status : 0;
      if (status === 410) this.step.set('over');
      else {
        this.refusal.set(
          status === 403 ? 'wrongCode' : status === 429 ? 'waitMinute' : 'neverFound',
        );
        this.step.set('code');
      }
    }
    this.isTrying.set(false);
  }

  /** Asks what is on the table, draws it if it changed, then asks again a little later. */
  private async follow(): Promise<void> {
    clearTimeout(this.timer);
    try {
      const table = await this.api.table();
      if (this.isClosed) return;
      const text = JSON.stringify(table);
      if (text !== this.last) this.table.set(table);
      this.last = text;
      this.failures.set(0);
    } catch (error) {
      if (this.isClosed) return;
      const status = error instanceof HttpErrorResponse ? error.status : 0;
      if (status === 401 || status === 410) return this.leave(status === 401 ? 'code' : 'over');
      this.failures.update((count) => count + 1);
    }
    this.timer = setTimeout(() => void this.follow(), DELAY);
  }

  /** Forgets the table: this device was not let in, or the game is over. */
  private leave(step: 'code' | 'over'): void {
    this.table.set(null);
    this.last = '';
    this.failures.set(0);
    this.step.set(step);
  }
}
