import { Component, computed, inject, input, model } from '@angular/core';
import { type Choice, skillsTwice } from '@rules/choices';
import { SKILL_NAMES, type Skill } from '@rules/sheet';
import { Language } from '../../core/language';
import { HeroStore } from '../hero/hero-store';
import { ChoiceStore } from './choice-store';

/** The skill taken in place of each one the character already had. */
export type Instead = Readonly<Partial<Record<Skill, Skill>>>;

/** Says which skills a choice gives for nothing, and offers another one in place of each: nobody has to take it. */
@Component({
  selector: 'app-skills-twice',
  template: `
    @let words = t().choices;
    @if (twice().length) {
      <p data-testid="twice">
        <strong>{{ words.skillsTwice(hero.hero()?.name ?? '', names()) }}</strong>
        {{ words.skillsTwiceHelp }}
      </p>
      @for (skill of twice(); track skill) {
        <label class="field">
          <span [class.visually-hidden]="twice().length === 1">
            {{ words.insteadOf(t().sheet.skills[skill]) }}
          </span>
          <select
            [attr.data-testid]="'instead-' + skill"
            (change)="take(skill, $any($event.target).value)"
          >
            <option value="">{{ words.otherSkill }}</option>
            @for (other of free(skill); track other) {
              <option [value]="other" [selected]="instead()[skill] === other">
                {{ t().sheet.skills[other] }}
              </option>
            }
          </select>
        </label>
      }
    }
  `,
  styles: `
    @use 'tokens' as *;

    :host {
      display: grid;
      gap: $space-2;
      max-width: 26rem;
    }
    p {
      margin-top: $space-3;
      line-height: 1.3;
    }
  `,
})
export class SkillsTwice {
  readonly choice = input.required<Choice>();
  readonly instead = model.required<Instead>();
  protected readonly t = inject(Language).texts;
  protected readonly hero = inject(HeroStore);
  private readonly store = inject(ChoiceStore);
  protected readonly twice = computed(() =>
    skillsTwice(this.store.sheet(), this.choice(), this.store.all()),
  );
  protected readonly names = computed(() =>
    this.t().choices.and(this.twice().map((skill) => this.t().sheet.skills[skill])),
  );

  /** Lists the skills that nothing gives yet, in alphabetical order. */
  protected free(skill: Skill): Skill[] {
    const names = this.t().sheet.skills;
    const { [skill]: _, ...others } = this.instead();
    const taken = [...this.choice().skills, ...Object.values(others)];
    return SKILL_NAMES.filter(
      (one) => !this.store.sheet().skills[one] && !taken.includes(one),
    ).sort((a, b) => names[a].localeCompare(names[b]));
  }

  /** Takes another skill in place of one, or none. */
  protected take(skill: Skill, other: Skill | ''): void {
    const { [skill]: _, ...others } = this.instead();
    this.instead.set(other ? { ...others, [skill]: other } : others);
  }
}
