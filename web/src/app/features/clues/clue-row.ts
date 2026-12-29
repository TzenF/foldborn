import { Component, ElementRef, inject, input, signal, viewChild } from '@angular/core';
import { type Clue, type Extras, MAX_CLUE } from '@rules/clues';
import type { Api } from '../../core/api';
import { Language } from '../../core/language';
import { cursor } from '../../shared/cursor';

/** A clue to tick when the players find it. The pencil opens it, to correct it or take it away. */
@Component({
  selector: 'app-clue-row',
  template: `
    @if (isOpen()) {
      <form (submit)="keep($event)" (keydown.escape)="open(false)">
        <label class="visually-hidden" [for]="clue().id">{{ t().clues.text }}</label>
        <textarea
          #field
          class="quiet"
          rows="3"
          data-testid="clue-text"
          [id]="clue().id"
          [maxLength]="longest"
          [value]="clue().text"
          (keydown.enter)="keep($event)"
        ></textarea>
        <button type="submit" class="link" data-testid="keep-clue">{{ t().clues.keep }}</button>
        <button type="button" class="link" data-testid="remove-clue" (click)="remove()">
          {{ t().clues.remove }}
        </button>
      </form>
    } @else {
      <label [class.found]="clue().found">
        <input
          type="checkbox"
          data-testid="clue"
          [checked]="clue().found"
          (change)="tick($event)"
        />
        <span>{{ clue().text }}</span>
      </label>
      <button
        #opener
        type="button"
        class="pencil"
        data-testid="edit-clue"
        [attr.aria-label]="t().clues.edit(clue().text)"
        [title]="t().clues.edit(clue().text)"
        (click)="open(true)"
      >
        <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 17L4 12L14 2L18 6L8 16Z" /></svg>
      </button>
    }
  `,
  styles: `
    @use 'tokens' as *;

    :host {
      display: flex;
      align-items: start;
      gap: $space-2;
    }
    form {
      flex: 1;
      .link {
        margin: $space-3 $space-3 $space-2 0;
      }
    }
    label:not(.visually-hidden) {
      display: grid;
      flex: 1;
      grid-template-columns: auto 1fr;
      gap: $space-3;
      line-height: 1.35;
      overflow-wrap: anywhere;
      cursor: pointer;
    }
    .found {
      color: $color-soft;
    }
    input {
      width: 1.5rem;
      height: 1.5rem;
      display: grid;
      margin: 0;
      border: $line solid $color-soft;
      background: $color-black;
      appearance: none;
      cursor: pointer;
      &:checked {
        border-color: $color-hero;
        background: $color-hero;
      }
      &:checked::before {
        content: '';
        margin: 0.2rem;
        background: $color-ink;
        clip-path: polygon(8% 50%, 22% 36%, 40% 56%, 78% 14%, 92% 28%, 40% 84%);
      }
    }
    .pencil {
      flex: none;
      width: 2rem;
      height: 2rem;
      margin-top: -$space-1;
      padding: $space-2;
      border: 0;
      background: none;
      color: $color-soft;
      cursor: pointer;
      &:hover {
        color: $color-text;
      }
    }
    svg {
      display: block;
      fill: none;
      stroke: currentColor;
      stroke-width: 2;
    }
  `,
})
export class ClueRow {
  readonly clue = input.required<Clue>();
  /** The chapter being played, where the clue is found. */
  readonly chapterId = input.required<string>();
  /** Saves a change, and tells whether it was kept. */
  readonly act = input.required<(change: (api: Api) => Promise<Extras>) => Promise<boolean>>();
  protected readonly t = inject(Language).texts;
  protected readonly longest = MAX_CLUE;
  protected readonly isOpen = signal(false);
  private readonly field = viewChild<ElementRef<HTMLTextAreaElement>>('field');
  private readonly opener = viewChild<ElementRef<HTMLElement>>('opener');
  private readonly cursorTo = cursor();

  /** Opens the clue, ready to be corrected, or closes it. */
  protected open(isOpen: boolean): void {
    this.isOpen.set(isOpen);
    this.cursorTo(() => this.field() ?? this.opener());
  }

  /** Remembers that the players found it, or not; the box goes back when that was not kept. */
  protected async tick(event: Event): Promise<void> {
    const box = event.target as HTMLInputElement;
    const [{ id }, found, chapterId] = [this.clue(), box.checked, this.chapterId()];
    const isKept = await this.act()((api) => api.findClue(id, found, found ? chapterId : null));
    if (!isKept) box.checked = !found;
  }

  /** Keeps the sentence as it was corrected. */
  protected async keep(event: Event): Promise<void> {
    event.preventDefault();
    const [{ id, text }, wanted] = [this.clue(), this.field()!.nativeElement.value.trim()];
    if (!wanted) return;
    if (wanted === text || (await this.act()((api) => api.writeClue(id, wanted)))) this.open(false);
  }

  /** Takes the clue away. */
  protected remove(): void {
    const { id } = this.clue();
    void this.act()((api) => api.dropClue(id));
  }
}
