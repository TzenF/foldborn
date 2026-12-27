import { Component, ElementRef, computed, effect, inject, signal, viewChild } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';
import { Language } from '../app/core/language';
import { ShownHere } from '../app/features/handouts/shown-here';
import { DEMO_TEXTS } from './demo-texts';
import { DemoStore } from './demo-store';

/** The pages of Foldborn, under a strip that says where the visitor is and lets them start over. */
@Component({
  selector: 'app-root',
  imports: [RouterOutlet, ShownHere],
  template: `
    @if (isReminded()) {
      <div class="strip" role="region" [attr.aria-label]="t().demo" data-testid="strip">
        <p>
          <strong>{{ t().demo }}</strong>
          {{ demo.forgets() ? t().forgets : t().stays }}
        </p>
        <button type="button" class="button" data-testid="reset" (click)="ask()">
          {{ t().reset }}
        </button>
      </div>
    }
    <router-outlet />
    <app-shown-here />
    <dialog #dialog aria-labelledby="reset-title" data-testid="reset-dialog">
      <h2 id="reset-title">{{ t().resetTitle }}</h2>
      <p>{{ t().resetHelp }}</p>
      @if (hasFailed()) {
        <p class="error" role="alert">{{ t().resetFailed }}</p>
      }
      <div class="actions">
        <button type="button" class="button button-main" data-testid="reset-now" (click)="reset()">
          {{ t().resetNow }}
        </button>
        <button type="button" class="button" data-testid="keep" autofocus (click)="dialog.close()">
          {{ t().keep }}
        </button>
      </div>
    </dialog>
  `,
  styleUrl: './demo-app.scss',
  host: { '[class.reminded]': 'isReminded()' },
})
export class DemoApp {
  protected readonly demo = inject(DemoStore);
  protected readonly hasFailed = signal(false);
  private readonly language = inject(Language);
  protected readonly t = computed(() => DEMO_TEXTS[this.language.code()]);
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  private readonly address = toSignal(
    inject(Router).events.pipe(
      filter((event) => event instanceof NavigationEnd),
      map(({ urlAfterRedirects }) => urlAfterRedirects.replace(/[?#].*/, '')),
    ),
    { initialValue: '/' },
  );
  /** The first page says it better, a fight needs all its room, and the players must see nothing of it. */
  protected readonly isReminded = computed(
    () => this.address() !== '/' && !/^\/table\/|\/fight$/.test(this.address()),
  );

  /** Opens the campaign again when the visitor changes the language: everything in it is written in both. */
  constructor() {
    const started = this.language.code();
    effect(() => {
      const code = this.language.code();
      if (code !== started) this.demo.reopen(code);
    });
  }

  /** Asks before erasing anything. */
  protected ask(): void {
    this.hasFailed.set(false);
    this.dialog().nativeElement.showModal();
  }

  /** Erases what the visitor did. */
  protected async reset(): Promise<void> {
    try {
      await this.demo.reset();
    } catch {
      this.hasFailed.set(true);
    }
  }
}
