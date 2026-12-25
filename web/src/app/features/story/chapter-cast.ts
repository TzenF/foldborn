import { Component, computed, inject, input, output, signal, viewChild } from '@angular/core';
import type { Campaign, Creature } from '@rules/campaign';
import { castOf } from '@rules/cast';
import { type Chapter, MAX_CAST } from '@rules/story';
import { Language } from '../../core/language';
import { CreatureDialog } from '../../shared/creature-dialog';
import { Faces } from '../cast/faces';
import { Stranger } from '../names/stranger';

/** The characters of a chapter: the players, and those the reader expects there, even without a map. */
@Component({
  selector: 'app-chapter-cast',
  imports: [CreatureDialog, Faces, Stranger],
  template: `
    <h2>{{ t().cast.title }}</h2>
    <app-faces [creatures]="cast()" [chosen]="who()" (picked)="picked.emit($event.id)">
      @if (!isFull()) {
        <button
          type="button"
          class="button"
          data-testid="add-cast"
          [attr.aria-expanded]="others().length ? choosing() : null"
          (click)="add()"
        >
          {{ choosing() ? t().cast.noAdd : t().cast.add }}
        </button>
        <button type="button" class="button" data-testid="open-stranger" (click)="stranger.open()">
          {{ t().names.open }}
        </button>
      }
    </app-faces>
    @if (choosing()) {
      <section [attr.aria-label]="t().cast.add" data-testid="choices">
        <p>{{ t().cast.who }}</p>
        <app-faces [creatures]="others()" (picked)="link($event.id)">
          <button type="button" class="button" data-testid="create-cast" (click)="create()">
            {{ t().cast.create }}
          </button>
        </app-faces>
      </section>
    }
    <app-creature-dialog #dialog (added)="keep($event)" />
    <app-stranger
      #stranger
      isInChapter
      [campaign]="campaign()"
      (added)="keep($event.creature)"
      (chose)="chose.emit($event)"
    />
  `,
  styles: `
    @use 'tokens' as *;

    :host,
    section {
      display: grid;
      gap: $space-4;
    }
    h2 {
      font-size: $title-md;
    }
    app-faces {
      --face: #{$token};
    }
    section app-faces {
      --face: #{$token-sm};
    }
    .button {
      align-self: center;
      margin-left: $space-3;
    }
  `,
})
export class ChapterCast {
  readonly campaign = input.required<Campaign>();
  readonly chapter = input.required<Chapter>();
  /** The one whose portrait is open. */
  readonly who = input<string | null>(null);
  readonly picked = output<string>();
  /** Those linked by the reader, after one was added. */
  readonly changed = output<readonly string[]>();
  /** Someone who did not exist before. */
  readonly created = output<Creature>();
  /** Where names come from, after it was chosen. */
  readonly chose = output<Pick<Campaign, 'names'>>();
  protected readonly t = inject(Language).texts;
  protected readonly choosing = signal(false);
  protected readonly cast = computed(() => castOf(this.chapter(), this.campaign()));
  protected readonly others = computed(() => {
    const here = this.cast();
    return this.campaign().creatures.filter((one) => !here.includes(one));
  });
  protected readonly isFull = computed(() => this.chapter().creatureIds.length >= MAX_CAST);
  private readonly dialog = viewChild.required<CreatureDialog>('dialog');

  /** Shows who can be added, or goes straight to the form when there is nobody. */
  protected add(): void {
    if (this.others().length) this.choosing.update((open) => !open);
    else this.create();
  }

  /** Opens the form of a new character. */
  protected create(): void {
    this.dialog().open(this.campaign().id, 'other');
  }

  /** Puts someone in the chapter, and tells who it is. */
  protected link(id: string): void {
    this.changed.emit([...this.chapter().creatureIds, id]);
    this.choosing.set(false);
    this.picked.emit(id);
  }

  /** Keeps a character just created, in the campaign and in the chapter. */
  protected keep(creature: Creature): void {
    this.created.emit(creature);
    this.link(creature.id);
  }
}
