import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { Chapter } from '@rules/story';
import { fileUrl } from '../../core/api';
import { Invitations } from '../../core/invitations';
import { Language } from '../../core/language';
import { Paper } from '../../shared/paper';

/** What can be shown in a chapter, beside the map: one click puts it on the screens of the players. */
@Component({
  selector: 'app-handout-list',
  imports: [Paper, RouterLink],
  template: `
    @if (invitations.showFailed()) {
      <p class="error" role="alert">{{ t().handouts.failed }}</p>
    }
    @if (shown(); as handout) {
      <section data-testid="shown">
        @if (handout.imageId; as id) {
          <img [src]="fileUrl(id)" alt="" />
        } @else {
          <app-paper [text]="handout.text" />
        }
        <strong>{{ handout.name }}</strong>
        <p class="soft">
          {{ invitations.showing().screens ? t().handouts.seen : t().handouts.waiting }}
        </p>
        <button
          type="button"
          class="button"
          data-testid="withdraw"
          (click)="invitations.withdraw()"
        >
          {{ t().handouts.withdraw }}
        </button>
      </section>
    }
    @for (handout of others(); track handout.id) {
      <div class="row" data-testid="to-show">
        @if (handout.imageId; as id) {
          <img [src]="fileUrl(id)" alt="" />
        } @else {
          <app-paper [text]="handout.text" />
        }
        <div>
          <strong>{{ handout.name }}</strong>
          <button
            type="button"
            class="button button-main"
            data-testid="show"
            (click)="invitations.show(handout)"
          >
            {{ t().handouts.show }}
          </button>
        </div>
      </div>
    }
    @if (chapter().handouts.length) {
      @if (!invitations.showing().screens && !shown()) {
        <p class="soft">{{ t().handouts.here }}</p>
      }
    } @else {
      <p class="soft">{{ t().handouts.none }}</p>
      <a
        class="link"
        [routerLink]="['/campaigns', campaignId(), 'chapters', chapter().id]"
        data-testid="prepare"
      >
        {{ t().handouts.prepare }}
      </a>
    }
  `,
  styles: `
    @use 'tokens' as *;

    :host {
      display: grid;
      gap: $space-6;
    }
    section {
      display: grid;
      justify-items: start;
      gap: $space-2;
      app-paper,
      img {
        width: 100%;
        max-height: 50dvh;
        margin-bottom: $space-2;
        object-fit: contain;
        overflow-y: auto;
      }
    }
    strong {
      line-height: 1.2;
      overflow-wrap: anywhere;
    }
    .row {
      display: grid;
      grid-template-columns: 7rem 1fr;
      align-items: center;
      gap: $space-4;
      app-paper,
      img {
        width: 100%;
        height: 5.5rem;
        object-fit: cover;
        overflow: hidden;
        font-size: 0.75rem;
      }
      > div {
        display: grid;
        justify-items: start;
        gap: $space-2;
      }
    }
    .button-main {
      min-height: $control;
      padding: 0 $space-4;
    }
    a {
      font-weight: 700;
    }
  `,
})
export class HandoutList {
  readonly campaignId = input.required<string>();
  readonly chapter = input.required<Chapter>();
  protected readonly t = inject(Language).texts;
  protected readonly invitations = inject(Invitations);
  protected readonly fileUrl = fileUrl;
  /** What the players see now, even when it comes from another chapter. */
  protected readonly shown = computed(() => this.invitations.showing().handout);
  protected readonly others = computed(() =>
    this.chapter().handouts.filter(({ id }) => id !== this.shown()?.id),
  );
}
