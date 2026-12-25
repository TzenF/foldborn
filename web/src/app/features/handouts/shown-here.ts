import {
  Component,
  DOCUMENT,
  ElementRef,
  effect,
  inject,
  untracked,
  viewChild,
} from '@angular/core';
import { Invitations } from '../../core/invitations';
import { Language } from '../../core/language';
import { SeenHandoutView } from '../../shared/seen-handout';

/** The keys that move a long letter instead of closing it. */
const SCROLL = ['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown'];

/**
 * What the game master shows on their only computer: it fills the screen, with no secret around, and any key or any click
 * brings back the page as it was.
 */
@Component({
  selector: 'app-shown-here',
  imports: [SeenHandoutView],
  template: `
    <dialog
      #dialog
      data-testid="shown-here"
      [attr.aria-label]="t().handouts.back"
      (keydown)="press($event)"
      (click)="back()"
      (cancel)="back()"
    >
      @if (invitations.here(); as handout) {
        <app-seen-handout [handout]="handout" />
      }
    </dialog>
  `,
  styles: `
    @use 'tokens' as *;

    dialog {
      width: 100vw;
      max-width: none;
      height: 100dvh;
      max-height: none;
      padding: 0;
      border: 0;
      background: $color-black;
      cursor: none;
    }
  `,
  host: { '(document:fullscreenchange)': 'leaveWithScreen()' },
})
export class ShownHere {
  protected readonly t = inject(Language).texts;
  protected readonly invitations = inject(Invitations);
  private readonly document = inject(DOCUMENT);
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  /** Covers the page as soon as there is something to show here. */
  constructor() {
    effect(() => {
      const isShown = !!this.invitations.here();
      const dialog = this.dialog().nativeElement;
      untracked(() => {
        if (isShown && !dialog.open) {
          dialog.showModal();
          // Without the right to fill the screen, it still covers the whole page.
          void this.document.documentElement.requestFullscreen?.().catch(() => undefined);
        } else if (!isShown && dialog.open) {
          dialog.close();
          if (this.document.fullscreenElement) void this.document.exitFullscreen();
        }
      });
    });
  }

  /** Goes back with any key, except those that move a long letter. */
  protected press(event: KeyboardEvent): void {
    event.stopPropagation();
    if (event.repeat || SCROLL.includes(event.key)) return;
    event.preventDefault();
    this.back();
  }

  /** Goes back to the page, and stops showing. */
  protected back(): void {
    if (this.invitations.here()) void this.invitations.withdraw();
  }

  /** Goes back too when the browser leaves the full screen by itself. */
  protected leaveWithScreen(): void {
    if (!this.document.fullscreenElement) this.back();
  }
}
