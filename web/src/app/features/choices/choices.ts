import { Component, computed, effect, inject, input, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CHOICE_KINDS, type ChoiceKind, SUBCLASS_LEVEL, pointsToPlace } from '@rules/choices';
import { languagesLeft, languagesOn } from '@rules/languages';
import { CreatureToken } from '../../shared/creature-token';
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
      { part: 'spells' as const, value: choices.onSheet(sheet.spells.length) },
      { part: 'level' as const, value: `${sheet.level ?? 1}` },
    ];
  });
  /** What a tab still waits for: the points of the background, the languages of the rules. */
  protected readonly waiting = computed<Readonly<Record<string, string>>>(() => {
    const { choices } = this.t();
    const [sheet, chosen] = [this.store.sheet(), this.choices.chosen()];
    const points = pointsToPlace(sheet, chosen);
    const languages = this.choices.hidden().includes('languages')
      ? 0
      : languagesLeft(sheet, chosen);
    return {
      background: points ? choices.pointsToPlace(points) : '',
      languages: languages ? choices.languages.left(languages) : '',
    };
  });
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
