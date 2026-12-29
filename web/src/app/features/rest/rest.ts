import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import type { Campaign } from '@rules/campaign';
import { allChoices } from '@rules/choices';
import { readyChoices } from '@rules/ready';
import {
  RESTS,
  type Rest,
  canRest,
  diceLeft,
  hpOf,
  restBonus,
  restOf,
  slotsLeft,
  toReread,
} from '@rules/rest';
import { NUMBERS, valueOf } from '@rules/sheet';
import { Api } from '../../core/api';
import { Language } from '../../core/language';
import { Loaded } from '../../core/loaded';
import { CreatureToken } from '../../shared/creature-token';
import { NumberField } from '../../shared/fields';
import { Problem } from '../../shared/problem';
import { Stepper } from '../../shared/stepper';
import { CampaignBar } from '../campaign/campaign-bar';
import { RestStore } from './rest-store';

/** What a player rolled; the total is empty until it is written. */
interface Roll {
  readonly dice: number;
  readonly total: number | null;
}
const NO_ROLL: Roll = { dice: 0, total: null };
/** How many dice can be rolled by a character whose sheet does not count them. */
const MOST_DICE = 20;

/** A rest of the group: what it changes for everyone, before anything is written. */
@Component({
  selector: 'app-rest',
  imports: [CampaignBar, CreatureToken, NumberField, Problem, RouterLink, Stepper],
  templateUrl: './rest.html',
  styleUrl: './rest.scss',
  host: { '[attr.data-world]': 'campaign.value()?.world' },
})
export class RestPage {
  readonly id = input.required<string>();
  /** What the address says: a short rest or a long one. */
  readonly rest = input<Rest, string>('short', {
    transform: (name) => RESTS.find((one) => one === name) ?? 'short',
  });
  private readonly language = inject(Language);
  protected readonly t = this.language.texts;
  protected readonly campaign = new Loaded<Campaign>();
  protected readonly problem = signal<'outdated' | 'failed' | null>(null);
  protected readonly isBusy = signal(false);
  protected readonly limits = NUMBERS.hp;
  /** Those who stay awake. */
  private readonly awake = signal<readonly string[]>([]);
  private readonly rolls = signal<Readonly<Record<string, Roll>>>({});
  private readonly choices = computed(() =>
    allChoices(readyChoices(this.language.code()), this.campaign.value()?.choices ?? []),
  );
  /** The map where a fight goes on: nobody rests there. */
  protected readonly fight = computed(() => this.campaign.value()?.maps.find(({ fight }) => fight));
  /** Everything about each character: before, after, and what the reader decides. */
  protected readonly lines = computed(() => {
    const heroes = this.campaign.value()?.creatures.filter(({ side }) => side === 'hero') ?? [];
    const rest = this.rest();
    return heroes.map((hero) => {
      const { sheet } = hero;
      const can = canRest(sheet);
      const roll = this.rolls()[hero.id] ?? NO_ROLL;
      const isMissing = rest === 'short' && roll.dice > 0 && roll.total === null;
      const rolled = isMissing ? undefined : { dice: roll.dice, total: roll.total ?? 0 };
      const after = restOf(sheet, rest, this.choices(), rolled);
      const left = diceLeft(sheet);
      const [slots, slotsBefore] = [slotsLeft(after), slotsLeft(sheet)];
      return {
        hero,
        can,
        rests: can && !this.awake().includes(hero.id),
        roll,
        isMissing,
        after,
        dice: { left, most: left ?? MOST_DICE, all: sheet.level },
        bonus: bonusOf(restBonus(sheet, roll.dice || 1)),
        hasBonus: !!valueOf(sheet, 'mod.con'),
        hp: { now: hpOf({ ...sheet, ...after }), before: changed(hpOf(sheet), after.hp) },
        hitDiceBefore: changed(sheet.hitDiceLeft, after.hitDiceLeft),
        slots,
        slotsBefore: changed(slotsBefore?.left ?? null, slots?.left ?? null),
        slotsBack: (slots?.left ?? 0) - (slotsBefore?.left ?? 0),
        reread: toReread(sheet, rest),
      };
    });
  });
  protected readonly resting = computed(() => this.lines().filter(({ rests }) => rests));
  /** The names of those whose dice wait for their total. */
  protected readonly missing = computed(() =>
    this.t().choices.and(
      this.resting()
        .filter(({ isMissing }) => isMissing)
        .map(({ hero }) => hero.name),
    ),
  );
  private readonly api = inject(Api);
  private readonly router = inject(Router);
  private readonly store = inject(RestStore);

  /** Reads the campaign again each time the address names another one. */
  constructor() {
    effect(() => {
      this.id();
      untracked(() => void this.load());
    });
  }

  /** Reads the campaign. */
  protected async load(): Promise<void> {
    await this.campaign.load(() => this.api.campaign(this.id()));
  }

  /** Wakes a character up, or lets them rest. */
  protected toggle(id: string): void {
    this.awake.update((awake) =>
      awake.includes(id) ? awake.filter((one) => one !== id) : [...awake, id],
    );
  }

  /** Changes what a player rolled. */
  protected roll(id: string, part: Partial<Roll>): void {
    this.rolls.update((rolls) => {
      const roll = { ...(rolls[id] ?? NO_ROLL), ...part };
      return { ...rolls, [id]: roll.dice ? roll : NO_ROLL };
    });
  }

  /** Writes the rest on every sheet at once, then goes back to the session, where it can be undone. */
  protected async go(): Promise<void> {
    this.isBusy.set(true);
    const group = this.resting();
    const isAll = group.length === this.lines().length;
    const problem = await this.store.take(this.id(), this.rest(), group, isAll);
    if (problem === 'outdated') await this.load();
    this.problem.set(problem);
    this.isBusy.set(false);
    if (!problem) await this.router.navigate(['/campaigns', this.id()]);
  }
}

/** Gives the number there was before, when it is not the same any more. */
function changed(before: number | null, after: number | null): number | null {
  return before === after ? null : before;
}

/** Writes what is added to the dice, with some room around the sign. */
function bonusOf(bonus: number): string {
  return `${bonus < 0 ? '−' : '+'} ${Math.abs(bonus)}`;
}
