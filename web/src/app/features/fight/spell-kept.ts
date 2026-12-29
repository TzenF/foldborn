import {
  Component,
  ElementRef,
  computed,
  inject,
  input,
  linkedSignal,
  viewChild,
} from '@angular/core';
import { MAX_WORDS } from '@rules/campaign';
import { castSpell } from '@rules/fight';
import type { Pawn } from '@rules/map-state';
import { Language } from '../../core/language';
import { cursor } from '../../shared/cursor';
import { FightStore } from './fight-store';

/** The spell a pawn keeps going by concentrating: written once, replaced by the next one. */
@Component({
  selector: 'app-spell-kept',
  template: `
    <div class="row">
      <h3>{{ t().states.spell }}</h3>
      @if (!isAdding()) {
        <button #opener type="button" class="link" data-testid="cast" (click)="open(true)">
          {{ t().states.castSpell }}
        </button>
      }
    </div>
    @if (pawn().spell && !isAdding()) {
      <div class="row">
        <strong data-testid="spell">{{ pawn().spell }}</strong>
        <button type="button" class="link" data-testid="end-spell" (click)="cast('')">
          {{ t().states.endSpell }}
        </button>
      </div>
    }
    @if (isAdding()) {
      <form (submit)="$event.preventDefault(); cast(name.value)">
        <label class="field">
          {{ t().states.spellName }}
          <input
            #name
            type="text"
            list="their-spells"
            autocomplete="off"
            data-testid="spell-name"
            [maxLength]="longest"
          />
        </label>
        <datalist id="their-spells">
          @for (spell of spells(); track $index) {
            <option [value]="spell"></option>
          }
        </datalist>
        <button type="submit" class="button" data-testid="keep-spell">{{ t().add }}</button>
        <button type="button" class="button" data-testid="no-spell" (click)="open(false)">
          {{ t().cancel }}
        </button>
      </form>
    }
  `,
  styles: `
    @use 'tokens' as *;

    :host {
      display: grid;
      gap: $space-2;
    }
    h3 {
      font-size: $text-lg;
    }
    .row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: $space-3;
      min-height: 2.25rem;
    }
    strong {
      overflow-wrap: anywhere;
    }
    .link {
      flex: none;
    }
    form {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: $space-2;
      label {
        grid-column: 1 / -1;
      }
    }
  `,
})
export class SpellKept {
  readonly pawn = input.required<Pawn>();
  protected readonly t = inject(Language).texts;
  protected readonly longest = MAX_WORDS;
  private readonly store = inject(FightStore);
  protected readonly isAdding = linkedSignal({
    source: computed(() => this.pawn().id),
    computation: () => false,
  });
  /** The spells of its sheet, to choose from. */
  protected readonly spells = computed(() =>
    (this.store.creatureOf(this.pawn())?.sheet.spells ?? []).flatMap(({ name }) => name || []),
  );

  private readonly opener = viewChild<ElementRef<HTMLElement>>('opener');
  private readonly field = viewChild<ElementRef<HTMLElement>>('name');
  private readonly cursorTo = cursor();

  /** Opens the form of a spell, or closes it. */
  protected open(isAdding: boolean): void {
    this.isAdding.set(isAdding);
    this.cursorTo(() => this.field() ?? this.opener());
  }

  /** Notes the spell in place of the one before; no name ends it. */
  protected cast(name: string): void {
    this.store.act((scene) => castSpell(scene, this.pawn().id, name), true);
    this.open(false);
  }
}
