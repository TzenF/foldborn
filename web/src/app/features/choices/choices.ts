import { DOCUMENT } from '@angular/common';
import {
  Component,
  ElementRef,
  computed,
  effect,
  inject,
  input,
  untracked,
  viewChildren,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { CHOICE_KINDS, type ChoiceKind, SUBCLASS_LEVEL } from '@rules/choices';
import { languagesOn } from '@rules/languages';
import { CreatureToken } from '../../shared/creature-token';
import { cursor } from '../../shared/cursor';
import { Problem } from '../../shared/problem';
import { SaveStatusLine } from '../../shared/save-status';
import { Source } from '../../shared/source';
import { CampaignBar } from '../campaign/campaign-bar';
import { HeroPage } from '../hero/hero-page';
import { HeroStore } from '../hero/hero-store';
import { ChoiceStore } from './choice-store';
import { LanguagePick } from './language-pick';
import { LevelUp } from './level-up';
import { Pick } from './pick';
import { SpellPick } from './spell-pick';

/** Where a character is made from lists: its species, its class, its languages, its spells, its next level. */
@Component({
  selector: 'app-choices',
  imports: [
    CampaignBar,
    CreatureToken,
    LanguagePick,
    LevelUp,
    Pick,
    Problem,
    RouterLink,
    SaveStatusLine,
    Source,
    SpellPick,
  ],
  providers: [HeroStore, ChoiceStore],
  templateUrl: './choices.html',
  styleUrl: './choices.scss',
})
export class ChoicesPage extends HeroPage {
  /** What the address says to choose. */
  readonly part = input<string>('species');
  /** The choice that was just invented for this character. */
  readonly fresh = input<string>();
  private readonly choices = inject(ChoiceStore);
  /** The kind being chosen, when it is not languages, spells or the next level. */
  protected readonly kind = computed<ChoiceKind | null>(() => {
    const part = this.part();
    if (part === 'languages' || part === 'spells' || part === 'level') return null;
    return CHOICE_KINDS.find((kind) => kind === part) ?? 'species';
  });
  /** The tabs, each with what the character already has. */
  protected readonly tabs = computed(() => {
    const { choices } = this.t();
    const sheet = this.store.sheet();
    return [
      ...CHOICE_KINDS.map((part) => ({
        part,
        value:
          sheet[part] ||
          (part === 'subclass' && (sheet.level ?? 1) < SUBCLASS_LEVEL
            ? choices.atLevel(SUBCLASS_LEVEL)
            : choices.toChoose),
      })),
      { part: 'languages' as const, value: choices.onSheet(languagesOn(sheet).length) },
      { part: 'spells' as const, value: this.spells() },
      { part: 'level' as const, value: `${sheet.level ?? 1}` },
    ];
  });
  /** What a tab still waits for, once its choice is made: points, skills, languages or spells. */
  protected readonly waiting = computed<Readonly<Record<string, string>>>(() => {
    const { choices } = this.t();
    const words = {
      choice: () => '',
      points: choices.pointsToPlace,
      skills: choices.skillsToChoose,
      languages: choices.languages.left,
      spells: choices.languages.left,
    };
    return Object.fromEntries(
      Object.entries(this.choices.waits()).map(([step, { kind, count }]) => [
        step,
        words[kind](count),
      ]),
    );
  });
  protected readonly on = computed(() => this.kind() ?? this.part());
  /** Sums up who the character is so far. */
  protected readonly summary = computed(() => {
    const { species, role, level } = this.store.sheet();
    const rank = level === null ? '' : this.t().level(level);
    return [species, [role, rank].filter(Boolean).join(' ')].filter(Boolean).join(', ');
  });
  /** Says how many spells there are, or why there are none. */
  private spells(): string {
    const { choices } = this.t();
    const { role, spells } = this.store.sheet();
    if (spells.length) return choices.onSheet(spells.length);
    if (!role.trim()) return choices.byClass;
    const isKnown = !!this.choices.chosen().role;
    return isKnown && !this.choices.magic() ? choices.noMagic : choices.onSheet(0);
  }

  private readonly links = viewChildren<ElementRef<HTMLElement>>('link');

  /** What was written on one tab is only undone there. The button that led to the next one leaves the cursor on it. */
  constructor() {
    super();
    const page = inject(DOCUMENT);
    const moveTo = cursor();
    let last = '';
    effect(() => {
      const part = this.part();
      untracked(() => this.choices.forget());
      if (last && last !== part)
        moveTo(() =>
          page.activeElement === page.body
            ? this.links().find(({ nativeElement }) => nativeElement.ariaCurrent)
            : undefined,
        );
      last = part;
    });
  }
}
