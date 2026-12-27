import { Component, computed, inject, input, linkedSignal } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  type Choice,
  type Raise,
  fill,
  gainsAt,
  magicAt,
  raise,
  skillHint,
  subclassHint,
  writeName,
} from '@rules/choices';
import { ABILITIES, NUMBERS, type Skill } from '@rules/sheet';
import { Language } from '../../core/language';
import { NumberField } from '../../shared/fields';
import { ChoiceStore } from './choice-store';
import { Points } from './points';
import { Written } from './written';

/** Everything a choice brings, what is left to decide, and the button that writes it on the sheet. */
@Component({
  selector: 'app-choice-detail',
  imports: [NumberField, Points, RouterLink, Written],
  templateUrl: './choice-detail.html',
  styleUrl: './choice-detail.scss',
})
export class ChoiceDetail {
  readonly choice = input.required<Choice>();
  readonly campaignId = input.required<string>();
  readonly heroId = input.required<string>();
  protected readonly t = inject(Language).texts;
  protected readonly store = inject(ChoiceStore);
  protected readonly limits = [1, 30] as const;
  protected readonly maxLevel = NUMBERS.level[1];
  /** How many points a background gives to the abilities. */
  protected readonly given = 3;
  private readonly id = computed(() => this.choice().id);
  protected readonly level = computed(() => this.store.sheet().level ?? 1);
  /** The skills taken, that start again with each choice. A background gives all of its own. */
  protected readonly skills = linkedSignal<string, readonly Skill[]>({
    source: this.id,
    computation: () => {
      const { skills, skillCount } = this.choice();
      return skills.length === skillCount ? skills : [];
    },
  });
  protected readonly isGiven = computed(
    () => this.choice().skills.length === this.choice().skillCount,
  );
  /** The abilities still empty, with the score proposed for each. */
  protected readonly scores = linkedSignal<string, readonly (number | null)[]>({
    source: this.id,
    computation: () => ABILITIES.map((_, at) => this.choice().scores[at] ?? null),
  });
  protected readonly empty = computed(() =>
    this.choice().kind === 'role'
      ? ABILITIES.map((ability, at) => ({ ability, at })).filter(
          ({ ability }) => this.store.sheet().abilities[ability] === null,
        )
      : [],
  );
  /** Asked for from the start for who has nothing yet. */
  protected readonly kit = linkedSignal<string, boolean>({
    source: this.id,
    computation: () => !this.store.sheet().items.length,
  });
  protected readonly points = linkedSignal<string, Raise>({
    source: this.id,
    computation: () => ({}),
  });
  protected readonly hasPoints = computed(() => Object.values(this.points()).some(Boolean));
  protected readonly canRaise = computed(() =>
    this.choice().abilities.every((ability) => this.store.sheet().abilities[ability] !== null),
  );
  /** What the choice gives at the level of the character, and what comes later. */
  protected readonly gains = computed(() => gainsAt(this.choice(), this.level()));
  protected readonly later = computed(() =>
    this.choice().gains.filter(({ level }) => level > this.level()),
  );
  /** What can be read at a glance. */
  protected readonly facts = computed(() => {
    const { choices, sheet } = this.t();
    const { size, speed, hitDie, saves, scores, casting, training, abilities, role } =
      this.choice();
    const names = (list: readonly (typeof ABILITIES)[number][]) =>
      choices.and(list.map((ability) => sheet.abilities[ability]));
    const best = scores.length ? ABILITIES.filter((_, at) => (scores[at] ?? 0) >= FAVOURED) : [];
    const magic = magicAt(casting, this.level());
    const lines = training
      .split('\n')
      .filter(Boolean)
      .map((line) => {
        const at = line.indexOf(':');
        return at < 0
          ? { name: '', text: line }
          : { name: line.slice(0, at).trim(), text: line.slice(at + 1).trim() };
      });
    return [
      { name: choices.facts.of, text: role },
      { name: choices.facts.size, text: size },
      { name: choices.facts.speed, text: speed },
      { name: choices.facts.hitDie, text: hitDie ? `d${hitDie}` : '' },
      { name: choices.facts.firstHp, text: hitDie ? choices.firstHpText(hitDie) : '' },
      { name: choices.facts.favour, text: names(best) },
      { name: choices.facts.saves, text: names(saves) },
      { name: choices.facts.abilities, text: names(abilities) },
      {
        name: choices.facts.casts,
        text: magic ? choices.magic(magic.prepared, magic.cantrips) : '',
      },
      ...lines,
    ].filter(({ text }) => text);
  });
  /** Lists the starting equipment in one sentence. */
  protected readonly equipment = computed(() => {
    const { items, gold } = this.choice();
    const { choices } = this.t();
    const things = items.map(({ name, quantity }) =>
      (quantity ?? 1) > 1 ? `${quantity} ${name.toLowerCase()}` : name.toLowerCase(),
    );
    return choices.and([...things, ...(gold ? [choices.gold(gold)] : [])]);
  });
  /** What leaves the rules, if anything does. */
  protected readonly hint = computed(() => {
    const choice = this.choice();
    const early =
      choice.kind === 'subclass'
        ? subclassHint(this.store.sheet(), choice, this.store.all())
        : null;
    return early ?? skillHint(choice, this.skills().length);
  });

  /** Tells whether the character already has a skill. */
  protected isKnown(skill: Skill): boolean {
    return !!this.store.sheet().skills[skill];
  }

  /** Takes a skill, or leaves it. */
  protected toggle(skill: Skill): void {
    this.skills.update((taken) =>
      taken.includes(skill) ? taken.filter((one) => one !== skill) : [...taken, skill],
    );
  }

  /** Changes a proposed score. */
  protected setScore(at: number, score: number | null): void {
    this.scores.update((scores) => scores.map((old, index) => (index === at ? score : old)));
  }

  /** Fills in the empty boxes of the sheet. */
  protected fill(): void {
    const picks = { skills: this.skills(), scores: this.scores(), kit: this.kit() };
    this.store.apply((sheet, choices) => fill(sheet, this.choice(), choices, picks));
    if (!this.isGiven()) this.skills.set([]);
  }

  /** Writes the name and nothing else. */
  protected write(): void {
    this.store.apply((sheet) => writeName(sheet, this.choice()));
  }

  /** Adds the points of a background to the abilities. */
  protected raise(): void {
    this.store.apply((sheet, choices) => raise(sheet, this.points(), choices));
    this.points.set({});
  }
}

/** From this score, an ability is one of the two that matter for a class. */
const FAVOURED = 14;
