import { DOCUMENT } from '@angular/common';
import {
  Component,
  ElementRef,
  computed,
  effect,
  inject,
  input,
  signal,
  viewChild,
  viewChildren,
} from '@angular/core';
import type { Creature } from '@rules/campaign';
import { SPELL_LEVELS, sentences, signed, valueOf } from '@rules/sheet';
import { glued } from '../../core/french';
import { Language } from '../../core/language';
import { cursor } from '../../shared/cursor';
import { Pips } from '../../shared/pips';
import { CastSlot } from './cast-slot';
import { type Cast, FightStore, aimOf } from './fight-store';

/** Writes a few words after a colon: “Range: self”. */
const inside = (words: string) => words.charAt(0).toLocaleLowerCase() + words.slice(1);

/** The spells of the one who plays, level by level: each opens on all that the sheet says about it. */
@Component({
  selector: 'app-fight-spells',
  imports: [CastSlot, Pips],
  template: `
    <h2>{{ t().fight.spellTitle }}</h2>
    @if (numbers()) {
      <p class="soft" data-testid="spell-numbers">{{ numbers() }}</p>
    }
    @for (group of groups(); track group.level) {
      <div class="level" [attr.data-testid]="'spells-' + group.level">
        <h3>{{ group.level ? t().sheet.spellLevel(group.level) : t().sheet.cantrips }}</h3>
        @if (store.slots()[group.level - 1]; as slots) {
          @if (slots.max) {
            <app-pips
              [small]="true"
              [count]="slots.max"
              [full]="slots.max - slots.used"
              [label]="t().fight.slot(group.level)"
              (changed)="store.spend(group.level, $event === 1 ? -1 : 1)"
            />
          }
        }
      </div>
      @for (spell of group.spells; track spell.at) {
        <button
          #line
          type="button"
          class="spell"
          data-testid="read-spell"
          [disabled]="!spell.lines.length"
          [attr.aria-expanded]="spell.lines.length ? open()?.at === spell.at : null"
          (click)="toggle(spell)"
        >
          <strong>{{ spell.name }}</strong>
          <span>{{ spell.effect }}</span>
          @if (spell.lines.length) {
            <svg viewBox="0 0 14 9" aria-hidden="true"><path d="M1 1l6 6 6-6" /></svg>
          }
        </button>
        @if (open()?.at === spell.at) {
          <div #text class="text" data-testid="spell-text">
            @for (line of spell.lines; track $index) {
              <p>{{ line }}</p>
            }
            @if (spell.aim; as aim) {
              <button
                type="button"
                class="button"
                data-testid="lay-spell"
                (click)="store.startAim({ ...aim, cast: open()!.cast })"
              >
                {{ t().fight.layShape[aim.shape] }}
              </button>
            }
            @if (open()!.cast; as cast) {
              <app-cast-slot [cast]="cast" />
            }
          </div>
        }
      }
    }
  `,
  styles: `
    @use 'tokens' as *;

    h2 {
      font-size: $title-md;
    }
    .level {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: $space-3;
      min-height: $control-sm;
      margin-top: $space-2;
    }
    h3 {
      flex: none;
      margin: 0;
      color: $color-soft;
      font: 400 #{$text-md}/#{1.25} $font-body;
    }
    .spell {
      display: flex;
      align-items: center;
      gap: $space-3;
      width: 100%;
      min-height: $control;
      padding: $space-1 0;
      border: 0;
      border-bottom: $line solid $color-ground;
      background: none;
      line-height: 1.1;
      text-align: left;
      cursor: pointer;
      &:hover {
        background: $color-ground;
      }
      &:disabled {
        background: none;
        cursor: default;
      }
      span {
        flex: 1;
        color: $color-soft;
        font-size: $text-sm;
        text-align: right;
        text-wrap: balance;
      }
      svg {
        flex: none;
        width: 0.875rem;
        fill: none;
        stroke: currentColor;
        stroke-width: 2.4;
      }
      &[aria-expanded='true'] svg {
        transform: rotate(180deg);
      }
    }
    .text {
      display: grid;
      gap: $space-2;
      margin-bottom: $space-2;
      padding: $space-3 $space-4;
      border-left: 4px solid $color-hero;
      background: $color-black;
      line-height: 1.25;
    }
    p {
      overflow-wrap: anywhere;
    }
  `,
})
export class SpellList {
  readonly creature = input.required<Creature>();
  protected readonly t = inject(Language).texts;
  protected readonly store = inject(FightStore);
  /** The spell being read, by its place on the sheet, and the slot it costs. */
  protected readonly open = signal<{ readonly at: number; readonly cast: Cast | null } | null>(
    null,
  );
  private readonly text = viewChild<ElementRef<HTMLElement>>('text');
  private readonly names = viewChildren<ElementRef<HTMLElement>>('line');

  /**
   * Puts the cursor on the first spell when the button that opened the list went away, and shows the whole text of a
   * spell opened at the bottom of the panel, with its button.
   */
  constructor() {
    const page = inject(DOCUMENT);
    cursor()(() => (page.activeElement === page.body ? this.names()[0] : undefined));
    effect(() => this.text()?.nativeElement.scrollIntoView?.({ block: 'nearest' }));
  }

  /** Opens a spell, or closes it: opened again, it is cast again. */
  protected toggle({ at, name, level }: { at: number; name: string; level: number }): void {
    this.open.set(this.open()?.at === at ? null : { at, cast: this.store.castOf(name, level) });
  }

  /** What the others roll against, and what the caster adds to an attack. */
  protected readonly numbers = computed(() => {
    const { sheet } = this.creature();
    return this.t().fight.spellNumbers(
      valueOf(sheet, 'spellDc'),
      signed(valueOf(sheet, 'spellAttack')),
    );
  });
  protected readonly groups = computed(() => {
    const { fight, sheet } = this.t();
    const spells = this.creature().sheet.spells.map((spell, at) => {
      const { name, level, effect, range, duration, description } = spell;
      const reach = sentences(
        range && `${sheet.spell.range}${fight.colon}${inside(range)}`,
        duration && `${sheet.spell.duration}${fight.colon}${inside(duration)}`,
      );
      const lines = [reach, ...glued(description).split('\n')].filter((line) => line.trim());
      return { at, name, level, effect, lines, aim: aimOf(name, range, effect, description) };
    });
    return Array.from({ length: SPELL_LEVELS + 1 }, (_, level) => ({
      level,
      spells: spells.filter((spell) => spell.level === level),
    })).filter((group) => group.spells.length);
  });
}
