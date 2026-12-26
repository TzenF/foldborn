import { Component, ElementRef, inject, input, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { Campaign } from '@rules/campaign';
import { Language } from '../../core/language';

/** The universe of the campaign, to read again over the story. It is written in the settings. */
@Component({
  selector: 'app-universe-dialog',
  imports: [RouterLink],
  template: `
    <dialog #dialog aria-labelledby="universe-title">
      <h2 id="universe-title">{{ t().universe }}</h2>
      <p data-testid="universe-text" [class.soft]="!campaign().universe.trim()">
        {{ campaign().universe.trim() || t().universeEmpty }}
      </p>
      <div class="dialog-actions">
        <a
          class="button"
          data-testid="edit-universe"
          [routerLink]="['/campaigns', campaign().id, 'settings']"
          (click)="dialog.close()"
        >
          {{ t().pages.editUniverse }}
        </a>
        <button type="button" class="button" data-testid="close-universe" (click)="dialog.close()">
          {{ t().cast.close }}
        </button>
      </div>
    </dialog>
  `,
  styles: `
    @use 'tokens' as *;

    dialog {
      width: min(#{$form}, calc(100vw - #{$space-8}));
    }
    h2 {
      font-size: $title-md;
    }
    p {
      margin: $space-4 0 $space-6;
      font-size: $text-lg;
      line-height: 1.5;
      white-space: pre-line;
      overflow-wrap: anywhere;
    }
  `,
})
export class UniverseDialog {
  readonly campaign = input.required<Campaign>();
  protected readonly t = inject(Language).texts;
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  /** Opens over the story. */
  open(): void {
    this.dialog().nativeElement.showModal();
  }
}
