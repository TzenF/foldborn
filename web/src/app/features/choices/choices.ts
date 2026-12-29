import { Component, computed, effect, inject, input, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CHOICE_KINDS, type ChoiceKind, SUBCLASS_LEVEL, pointsToPlace } from '@rules/choices';
import { CreatureToken } from '../../shared/creature-token';
import { Problem } from '../../shared/problem';
import { SaveStatusLine } from '../../shared/save-status';
import { Source } from '../../shared/source';
import { CampaignBar } from '../campaign/campaign-bar';
import { HeroPage } from '../hero/hero-page';
import { HeroStore } from '../hero/hero-store';
import { ChoiceStore } from './choice-store';
import { LevelUp } from './level-up';
import { Pick } from './pick';
import { SpellPick } from './spell-pick';

/** Where a character is made from lists: its species, its class, its spells, its next level. */
@Component({
  selector: 'app-choices',
  imports: [
    CampaignBar,
    CreatureToken,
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
  /** The kind being chosen, when it is not spells or the next level. */
  protected readonly kind = computed<ChoiceKind | null>(() => {
    const part = this.part();
    if (part === 'spells' || part === 'level') return null;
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
      { part: 'spells' as const, value: choices.onSheet(sheet.spells.length) },
      { part: 'level' as const, value: `${sheet.level ?? 1}` },
    ];
  });
  /** The points of the background that no ability has received yet. */
  protected readonly points = computed(() =>
    pointsToPlace(this.store.sheet(), this.choices.chosen()),
  );
  protected readonly on = computed(() => this.kind() ?? this.part());
  /** Sums up who the character is so far. */
  protected readonly summary = computed(() => {
    const { species, role, level } = this.store.sheet();
    const rank = level === null ? '' : this.t().level(level);
    return [species, [role, rank].filter(Boolean).join(' ')].filter(Boolean).join(', ');
  });
  /** What was written on one tab is only undone there. */
  constructor() {
    super();
    effect(() => {
      this.part();
      untracked(() => this.choices.forget());
    });
  }
}
