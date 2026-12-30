import { Component, ElementRef, inject, viewChild, viewChildren } from '@angular/core';
import { MAX_WORDS } from '@rules/campaign';
import { type Attack, addLine, removeLine } from '@rules/sheet';
import { Language } from '../../../core/language';
import { cursor } from '../../../shared/cursor';
import { TextField } from '../../../shared/fields';
import { HeroStore } from '../hero-store';

/** The attacks, written as the player writes them. */
@Component({
  selector: 'app-attacks',
  imports: [TextField],
  template: `
    <h2>{{ t().sheet.attacks }}</h2>
    @for (attack of store.sheet().attacks; track $index; let at = $index) {
      <div class="line" data-testid="attack">
        <input
          #name
          class="quiet name"
          [placeholder]="t().sheet.attack.name"
          [attr.aria-label]="t().sheet.attack.name"
          [appText]="attack.name"
          (appTextChange)="write(at, 'name', $event)"
        />
        @for (part of parts; track part) {
          <input
            [class]="'quiet ' + part"
            [placeholder]="t().sheet.attack[part]"
            [attr.aria-label]="t().sheet.attack[part]"
            [appText]="attack[part]"
            (appTextChange)="write(at, part, $event)"
          />
        }
        <textarea
          class="quiet note"
          rows="1"
          [placeholder]="t().sheet.attack.note"
          [attr.aria-label]="t().sheet.attack.note"
          [max]="maxNote"
          [appText]="attack.note"
          (appTextChange)="write(at, 'note', $event)"
        ></textarea>
        @if (store.hero()?.side === 'hero') {
          <button
            type="button"
            class="link secret"
            data-testid="secret"
            [title]="t().fight.secretHelp"
            [attr.aria-pressed]="attack.secret"
            (click)="store.setLine('attacks', at, { secret: !attack.secret })"
          >
            {{ t().fight.secret }}
          </button>
        }
        <button
          type="button"
          class="link remove"
          [attr.aria-label]="t().sheet.removeLine(attack.name)"
          (click)="remove(at)"
        >
          ×
        </button>
      </div>
    }
    <button #adder type="button" class="button" data-testid="add-attack" (click)="add()">
      {{ t().sheet.addAttack }}
    </button>
  `,
  styles: `
    @use 'tokens' as *;

    :host {
      display: block;
    }
    h2 {
      margin-bottom: $space-3;
      font-size: $title-md;
    }
    .line {
      display: grid;
      grid-template-columns: minmax(0, 1.4fr) 3.5rem minmax(0, 1.3fr) 2rem;
      gap: 0 $space-3;
      margin-bottom: $space-3;
    }
    .name {
      font-weight: 700;
    }
    .bonus {
      color: $color-hero;
      font: 400 #{$title-sm}/#{1} $font-title;
    }
    .note {
      grid-column: 2 / 4;
    }
    .link {
      min-height: $control-sm;
    }
    .secret {
      grid-area: 2 / 1;
      justify-self: start;
      margin-top: $space-2;
    }
    .remove {
      grid-area: 1 / 4;
      padding: 0;
      font-size: $text-lg;
    }
    // On a phone, the damage and the range have a line of their own: nothing is cut.
    @media (max-width: $phone) {
      .line {
        grid-template-columns: minmax(0, 1fr) 3.5rem 2rem;
        gap: $space-1 $space-3;
        margin-bottom: $space-6;
      }
      .range {
        grid-column: 2 / -1;
      }
      .note {
        grid-column: 1;
      }
      .secret {
        grid-area: 3 / 2 / 4 / -1;
        place-self: start end;
        margin-top: 0;
      }
      .remove {
        grid-area: 1 / 3;
      }
    }
  `,
})
export class Attacks {
  protected readonly t = inject(Language).texts;
  protected readonly store = inject(HeroStore);
  protected readonly parts = ['bonus', 'damage', 'range'] as const;
  protected readonly maxNote = MAX_WORDS;

  /** Writes a part of an attack. */
  protected write(at: number, part: Exclude<keyof Attack, 'secret'>, text: string): void {
    this.store.setLine('attacks', at, { [part]: text });
  }

  private readonly names = viewChildren<ElementRef<HTMLElement>>('name');
  private readonly adder = viewChild<ElementRef<HTMLElement>>('adder');
  private readonly cursorTo = cursor();

  /** Adds an empty attack. */
  protected add(): void {
    this.store.apply((sheet) => addLine(sheet, 'attacks'));
    this.cursorTo(() => this.names().at(-1));
  }

  /** Removes an attack. */
  protected remove(at: number): void {
    this.store.apply((sheet) => removeLine(sheet, 'attacks', at));
    this.cursorTo(this.adder);
  }
}
