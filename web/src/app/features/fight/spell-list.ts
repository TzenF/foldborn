import {
  Component,
  ElementRef,
  computed,
  effect,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import type { Creature } from '@rules/campaign';
import { SPELL_LEVELS, sentences, signed, valueOf } from '@rules/sheet';
import { glued } from '../../core/french';
import { Language } from '../../core/language';
import { FightStore, aimOf } from './fight-store';

/** Writes a few words after a colon: “Range: self”. */
const inside = (words: string) => words.charAt(0).toLocaleLowerCase() + words.slice(1);

/** The spells of the one who plays, level by level: each opens on all that the sheet says about it. */
@Component({
  selector: 'app-fight-spells',
  template: `
    <h2>{{ t().fight.spellTitle }}</h2>
    @if (numbers()) {
      <p class="soft" data-testid="spell-numbers">{{ numbers() }}</p>
    }
    @for (group of groups(); track group.level) {
      <h3>{{ group.level ? t().sheet.spellLevel(group.level) : t().sheet.cantrips }}</h3>
      @for (spell of group.spells; track spell.at) {
        <button
          type="button"
          class="spell"
          data-testid="read-spell"
          [disabled]="!spell.lines.length"
          [attr.aria-expanded]="spell.lines.length ? open() === spell.at : null"
          (click)="open.set(open() === spell.at ? null : spell.at)"
        >
          <strong>{{ spell.name }}</strong>
          <span>{{ spell.effect }}</span>
          @if (spell.lines.length) {
            <svg viewBox="0 0 14 9" aria-hidden="true"><path d="M1 1l6 6 6-6" /></svg>
          }
        </button>
        @if (open() === spell.at) {
          <div #text class="text" data-testid="spell-text">
            @for (line of spell.lines; track $index) {
              <p>{{ line }}</p>
            }
            @if (spell.aim; as aim) {
              <button
                type="button"
                class="button"
                data-testid="lay-spell"
                (click)="store.startAim(aim)"
              >
                {{ t().fight.layShape[aim.shape] }}
              </button>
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
    h3 {
      margin: $space-3 0 0;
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
  /** The spell being read, by its place on the sheet. */
  protected readonly open = signal<number | null>(null);
  private readonly text = viewChild<ElementRef<HTMLElement>>('text');

  /** Shows the whole text of a spell opened at the bottom of the panel, with its button. */
  constructor() {
    effect(() => this.text()?.nativeElement.scrollIntoView?.({ block: 'nearest' }));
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
