import { Component, computed, inject, model } from '@angular/core';
import type { SpellContent } from '@rules/choices';
import { SPELL_LEVELS } from '@rules/sheet';
import { Language } from '../../core/language';
import { TextField } from '../../shared/fields';
import { OwnStore } from './own-store';

/** What a spell says beside its name. Only the level matters to the lists. */
@Component({
  selector: 'app-invent-spell',
  imports: [TextField],
  template: `
    @let one = spell();
    <fieldset>
      <legend>{{ t().choices.form.spellLevel }}</legend>
      <div class="chips">
        @for (level of levels; track level) {
          <button
            type="button"
            class="chip"
            [attr.data-testid]="'level-' + level"
            [attr.aria-pressed]="one.level === level"
            (click)="set({ level })"
          >
            {{ level || t().sheet.cantrips }}
          </button>
        }
      </div>
    </fieldset>
    <div class="fields">
      @for (part of parts; track part) {
        <label class="field">
          {{ t().sheet.spell[part] }}
          <input
            type="text"
            [attr.data-testid]="part"
            [appText]="one[part]"
            (appTextChange)="write(part, $event)"
          />
        </label>
      }
    </div>
    <label class="field">
      {{ t().sheet.spell.description }}
      <textarea
        rows="4"
        data-testid="description"
        [appText]="one.description"
        (appTextChange)="set({ description: $event })"
      ></textarea>
    </label>
    <fieldset>
      <legend>{{ t().choices.form.roles }}</legend>
      <div class="chips">
        @for (role of roles(); track role.key) {
          <button
            type="button"
            class="chip"
            data-testid="for-role"
            [attr.aria-pressed]="one.roles.includes(role.key)"
            (click)="toggle(role.key)"
          >
            {{ role.name }}
          </button>
        }
      </div>
    </fieldset>
  `,
  styles: `
    @use 'tokens' as *;

    :host {
      display: grid;
      gap: $space-6;
    }
    .fields {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(12rem, 1fr));
      gap: $space-4;
    }
    fieldset {
      margin: 0;
      padding: 0;
      border: 0;
    }
    legend {
      margin-bottom: $space-2;
      font-weight: 700;
    }
  `,
})
export class InventSpell {
  readonly spell = model.required<SpellContent>();
  protected readonly t = inject(Language).texts;
  protected readonly levels = Array.from({ length: SPELL_LEVELS + 1 }, (_, level) => level);
  protected readonly parts = ['effect', 'range', 'duration'] as const;
  private readonly store = inject(OwnStore);
  /** The classes that can cast: those of the free rules by their key, the reader's own by their name. */
  protected readonly roles = computed(() =>
    this.store
      .all()
      .filter(({ kind, own, casting }) => kind === 'role' && (own || casting))
      .map(({ name, own, casting }) => ({ name, key: own ? name : casting! })),
  );

  /** Changes a part. */
  protected set(part: Partial<SpellContent>): void {
    this.spell.update((spell) => ({ ...spell, ...part }));
  }

  /** Writes one of its short texts. */
  protected write(part: 'effect' | 'range' | 'duration', text: string): void {
    this.set({ [part]: text });
  }

  /** Gives the spell to a class, or takes it back. */
  protected toggle(role: string): void {
    const { roles } = this.spell();
    this.set({
      roles: roles.includes(role) ? roles.filter((one) => one !== role) : [...roles, role],
    });
  }
}
