import { DOCUMENT, NgTemplateOutlet } from '@angular/common';
import { Component, ElementRef, computed, inject, input, linkedSignal } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  type Choice,
  type Raise,
  addSkills,
  changedParts,
  fill,
  gainsAt,
  givesSkills,
  lineageAbility,
  magicAt,
  placePoints,
  pointsToPlace,
  skillHint,
  subclassHint,
  withLineage,
  writeName,
} from '@rules/choices';
import { ABILITIES, type Ability, NUMBERS, type Skill } from '@rules/sheet';
import { Language } from '../../core/language';
import { cursor } from '../../shared/cursor';
import { NumberField } from '../../shared/fields';
import { BackgroundPoints } from './background-points';
import { ChoiceStore } from './choice-store';
import { LineagePick } from './lineage-pick';
import { NextStep } from './next-step';
import { type Instead, SkillsTwice } from './skills-twice';
import { Written } from './written';

/** Everything a choice brings, what is left to decide, and the button that writes it on the sheet. */
@Component({
  selector: 'app-choice-detail',
  imports: [
    BackgroundPoints,
    LineagePick,
    NextStep,
    NgTemplateOutlet,
    NumberField,
    RouterLink,
    SkillsTwice,
    Written,
  ],
  templateUrl: './choice-detail.html',
  styleUrl: './choice-detail.scss',
})
export class ChoiceDetail {
  readonly choice = input.required<Choice>();
  readonly campaignId = input.required<string>();
  readonly heroId = input.required<string>();
  /** The character already has a name that no list knows: filling in this choice is not what comes next. */
  readonly isSettled = input(false);
  protected readonly t = inject(Language).texts;
  protected readonly store = inject(ChoiceStore);
  protected readonly limits = [1, 30] as const;
  protected readonly maxLevel = NUMBERS.level[1];
  private readonly id = computed(() => this.choice().id);
  protected readonly level = computed(() => this.store.sheet().level ?? 1);
  /** The skills taken, that start again with each choice. A background gives all of its own. */
  protected readonly skills = linkedSignal<string, readonly Skill[]>({
    source: this.id,
    computation: () => {
      const choice = this.choice();
      return givesSkills(choice) ? choice.skills : [];
    },
  });
  protected readonly isGiven = computed(() => givesSkills(this.choice()));
  /** The skills taken in place of those the character already had. */
  protected readonly instead = linkedSignal<string, Instead>({
    source: this.id,
    computation: () => ({}),
  });
  /** The lineage of the species, first the one of the sheet; empty while the question waits. */
  protected readonly lineage = linkedSignal<string, string>({
    source: this.id,
    computation: () => {
      const { species } = this.store.chosen();
      return species?.id === this.id() ? (species.lineage?.key ?? '') : '';
    },
  });
  /** The ability of the spells of the lineage: the one of the sheet, else the one of the class. */
  protected readonly ability = linkedSignal<string, Ability | null>({
    source: this.id,
    computation: () => {
      const usual = this.store.magic()?.ability;
      return (
        lineageAbility(this.store.sheet(), this.choice()) ??
        (usual && this.choice().lineages?.castWith[usual] ? usual : null)
      );
    },
  });
  protected readonly castAbilities = computed(() =>
    this.lineage() ? ABILITIES.filter((ability) => this.choice().lineages?.castWith[ability]) : [],
  );
  /** The choice with its lineage: this is what the page tells, and what the sheet receives. */
  protected readonly whole = computed(() => {
    const choice = this.choice();
    const lineage = choice.lineages?.options.find(({ key }) => key === this.lineage());
    return lineage ? withLineage(choice, lineage, this.ability()) : choice;
  });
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
  /** This very choice is on the sheet, with the same lineage. */
  protected readonly isThere = computed(() => {
    const there = this.store.chosen()[this.choice().kind];
    return there?.id === this.id() && (there.lineage?.key ?? '') === this.lineage();
  });
  /** How many skills it still leaves to choose. */
  protected readonly missing = computed(() => {
    const wait = this.store.waits()[this.choice().kind];
    return this.isThere() && wait?.kind === 'skills' ? wait.count : 0;
  });
  /** Something else than its skills could still be filled in, after its name was written by hand. */
  protected readonly hasMore = computed(() => {
    const sheet = this.store.sheet();
    const picks = { scores: this.scores(), kit: this.kit() };
    return changedParts(sheet, fill(sheet, this.whole(), this.store.all(), picks)).length > 0;
  });
  /** How many points still wait once this background is on the sheet. */
  protected readonly waiting = computed(() =>
    this.store.chosen().background?.id === this.id()
      ? pointsToPlace(this.store.sheet(), this.store.chosen())
      : 0,
  );
  /** What the choice gives at the level of the character, and what comes later. */
  protected readonly gains = computed(() => gainsAt(this.whole(), this.level()));
  protected readonly later = computed(() =>
    this.whole().gains.filter(({ level }) => level > this.level()),
  );
  /** What can be read at a glance. */
  protected readonly facts = computed(() => {
    const { choices, sheet } = this.t();
    const { size, speed, hitDie, saves, scores, casting, training, role, lineage } = this.whole();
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
      { name: choices.facts.resistance, text: lineage?.resistance ?? '' },
      { name: choices.facts.hitDie, text: hitDie ? `d${hitDie}` : '' },
      { name: choices.facts.firstHp, text: hitDie ? choices.firstHpText(hitDie) : '' },
      { name: choices.facts.favour, text: names(best) },
      { name: choices.facts.saves, text: names(saves) },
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
    const picks = {
      skills: [...this.skills(), ...Object.values(this.instead())],
      scores: this.scores(),
      kit: this.kit(),
      points: this.points(),
    };
    this.store.apply((sheet, choices) => fill(sheet, this.whole(), choices, picks));
    if (!this.isGiven()) this.skills.set([]);
    this.points.set({});
    this.goOn();
  }

  /** Adds the skills that the choice still left to take. */
  protected addSkills(): void {
    this.store.apply((sheet) => addSkills(sheet, this.skills()));
    this.skills.set([]);
    this.goOn();
  }

  private readonly page = inject(DOCUMENT);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly moveTo = cursor();

  /** Puts the cursor on what comes next when the button just pressed went away. */
  private goOn(): void {
    this.moveTo(() => {
      if (this.page.activeElement !== this.page.body) return undefined;
      const places = ['app-next-step a', '.waiting button:enabled', '.skills button:enabled'];
      const found = places.map((place) => this.host.querySelector<HTMLElement>(place));
      const next = found.find((one) => one);
      return next ? new ElementRef(next) : undefined;
    });
  }

  /** Writes the name and nothing else. */
  protected write(): void {
    this.store.apply((sheet) => writeName(sheet, this.whole()));
  }

  /** Adds the points that waited to the abilities. */
  protected place(): void {
    this.store.apply((sheet, choices) => placePoints(sheet, this.points(), choices));
    this.points.set({});
    this.goOn();
  }

  /** Stops asking for the points: the abilities already have them. */
  protected settle(): void {
    this.store.apply((sheet) => ({ ...sheet, pointsLeft: 0 }));
    this.points.set({});
    this.goOn();
  }
}

/** From this score, an ability is one of the two that matter for a class. */
const FAVOURED = 14;
