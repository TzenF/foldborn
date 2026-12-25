import { Component, computed, inject } from '@angular/core';
import { SKILL_NAMES, type Skill, trainSkill } from '@rules/sheet';
import { Language } from '../../../core/language';
import { BonusField, Corrected } from '../bonus';
import { HeroStore } from '../hero-store';
import { Training } from '../../../shared/pips';

/** The eighteen skills, in the alphabetical order of the reader. */
@Component({
  selector: 'app-skills',
  imports: [BonusField, Corrected, Training],
  template: `
    <h2>{{ t().sheet.skillsTitle }}</h2>
    <p class="key soft">
      <app-training [level]="1" /> {{ t().sheet.training[1] }} <app-training [level]="2" />
      {{ t().sheet.training[2] }}
    </p>
    <p class="soft">{{ t().sheet.canCorrect }}</p>
    @for (item of skills(); track item.skill) {
      @let level = store.sheet().skills[item.skill] ?? 0;
      <div class="line">
        <button
          type="button"
          [class.trained]="level"
          [attr.data-testid]="'train-' + item.skill"
          [attr.aria-label]="item.name + ' : ' + t().sheet.training[level]"
          (click)="train(item.skill)"
        >
          <app-training [level]="level" />
          {{ item.name }}
        </button>
        <app-bonus [bonus]="item.bonus" [label]="t().sheet.bonusOf(item.name)" />
      </div>
      <app-corrected [bonus]="item.bonus" />
    }
    <div class="line passive">
      {{ t().sheet.passive }}
      <app-bonus bonus="passive" [label]="t().sheet.passive" />
    </div>
    <app-corrected bonus="passive" />
  `,
  styles: `
    @use 'tokens' as *;

    :host {
      display: block;
    }
    h2 {
      margin-bottom: $space-2;
      font-size: $title-md;
    }
    .key,
    .line,
    button {
      display: flex;
      align-items: center;
      gap: $space-3;
    }
    .key {
      gap: $space-2;
    }
    .soft {
      margin-bottom: $space-1;
      font-size: $text-sm;
    }
    button {
      flex: 1;
      min-height: 2.5rem;
      padding: 0;
      border: 0;
      background: none;
      text-align: left;
      cursor: pointer;
    }
    .trained,
    app-bonus,
    .passive {
      font-weight: 700;
    }
    .passive {
      justify-content: space-between;
      margin-top: $space-3;
      padding: $space-2 $space-3;
      background: $color-ground;
      app-bonus {
        font: 400 #{$title-sm}/#{1.2} $font-title;
      }
    }
  `,
})
export class Skills {
  protected readonly t = inject(Language).texts;
  protected readonly store = inject(HeroStore);
  protected readonly skills = computed(() => namedSkills(this.t().sheet.skills));

  /** Goes from untrained to proficient, to expertise, and back. */
  protected train(skill: Skill): void {
    this.store.apply((sheet) => trainSkill(sheet, skill));
  }
}

/** Lists the skills with their names, in alphabetical order. */
export function namedSkills(names: Record<Skill, string>) {
  return SKILL_NAMES.map((skill) => ({
    skill,
    name: names[skill],
    bonus: `skill.${skill}` as const,
  })).sort((a, b) => a.name.localeCompare(b.name));
}
