import {
  Component,
  ElementRef,
  booleanAttribute,
  computed,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { MAX_WORDS } from '@rules/campaign';
import { MAX_HIDES, type Treasure, readFound } from '@rules/loot';
import { Api } from '../../core/api';
import { Language } from '../../core/language';
import { Drafts } from '../../core/notes';

/** Notes what the group finds: an item, then Enter, and what it hides when it hides something. */
@Component({
  selector: 'app-note-loot',
  imports: [RouterLink],
  template: `
    <form (submit)="note($event)">
      <div class="find">
        <label class="field">
          {{ t().loot.find }}
          <input
            #field
            type="text"
            autocomplete="off"
            data-testid="new-loot"
            [placeholder]="t().loot.findHelp"
            [maxLength]="limits.name"
            [value]="name()"
            (input)="write('', $event)"
          />
        </label>
        <ng-content />
      </div>
      @if (name().trim()) {
        <label class="field">
          {{ t().loot.hides }}
          <input
            type="text"
            autocomplete="off"
            data-testid="new-hides"
            [placeholder]="t().loot.hidesHelp"
            [maxLength]="limits.hides"
            [value]="hides()"
            (input)="write(':hides', $event)"
          />
        </label>
        <button type="submit" class="button" data-testid="note-loot" [disabled]="isBusy()">
          {{ t().loot.note }}
        </button>
      }
    </form>
    @if (hasFailed()) {
      <p class="error" role="alert">{{ t().loot.failed }}</p>
    } @else if (last() && !isOnPage()) {
      <p class="soft" role="status" data-testid="noted">
        {{ t().loot.noted(last()) }}
        <a class="link" [routerLink]="['/campaigns', campaignId(), 'loot']">{{ t().loot.see }}</a>
      </p>
    }
  `,
  styles: `
    @use 'tokens' as *;

    :host,
    form {
      display: grid;
      gap: $space-3;
    }
    .find {
      display: flex;
      flex-wrap: wrap;
      align-items: end;
      gap: $space-3 $space-4;
    }
    .find .field {
      flex: 1 1 18rem;
    }
    .button {
      justify-self: start;
    }
    p {
      line-height: 1.35;
      overflow-wrap: anywhere;
    }
  `,
})
export class NoteLoot {
  readonly campaignId = input.required<string>();
  /** The chapter where it is found. */
  readonly chapterId = input<string | null>(null);
  /** The page already shows the loot: what was noted appears there. */
  readonly isOnPage = input(false, { transform: booleanAttribute });
  readonly saved = output<Treasure>();
  protected readonly t = inject(Language).texts;
  protected readonly limits = { name: MAX_WORDS, hides: MAX_HIDES };
  protected readonly isBusy = signal(false);
  protected readonly hasFailed = signal(false);
  /** What was just noted. */
  protected readonly last = signal('');
  private readonly drafts = inject(Drafts);
  private readonly key = computed(() => `loot:${this.campaignId()}`);
  protected readonly name = computed(() => this.drafts.of(this.key()));
  protected readonly hides = computed(() => this.drafts.of(`${this.key()}:hides`));
  private readonly api = inject(Api);
  private readonly field = viewChild.required<ElementRef<HTMLInputElement>>('field');

  /** Keeps what is being written, so that looking elsewhere loses nothing. */
  protected write(part: '' | ':hides', event: Event): void {
    this.last.set('');
    this.drafts.set(this.key() + part, (event.target as HTMLInputElement).value);
  }

  /** Notes the item, and gets ready for the next one; it stays in the field when it could not be kept. */
  protected async note(event: Event): Promise<void> {
    event.preventDefault();
    const name = this.name().trim();
    if (!name || this.isBusy()) return;
    this.isBusy.set(true);
    try {
      const loot = { ...readFound(name), hides: this.hides(), chapterId: this.chapterId() };
      this.saved.emit(await this.api.addLoot(this.campaignId(), loot));
      this.drafts.set(this.key(), '');
      this.drafts.set(`${this.key()}:hides`, '');
      this.last.set(name);
      this.hasFailed.set(false);
      this.field().nativeElement.focus();
    } catch {
      this.hasFailed.set(true);
    } finally {
      this.isBusy.set(false);
    }
  }
}
