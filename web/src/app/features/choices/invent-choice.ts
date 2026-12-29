import {
  Component,
  ElementRef,
  computed,
  inject,
  input,
  model,
  viewChild,
  viewChildren,
} from '@angular/core';
import {
  CASTERS,
  type Caster,
  type ChoiceContent,
  type ChoiceKind,
  type Gain,
  HIT_DICE,
  MAX_GAIN,
  MAX_GAINS,
  MAX_KIT,
} from '@rules/choices';
import { MAX_WORDS } from '@rules/campaign';
import { ABILITIES, MAX_LEVEL, MAX_QUANTITY, SKILL_NAMES } from '@rules/sheet';
import { Language } from '../../core/language';
import { cursor } from '../../shared/cursor';
import { NumberField, TextField } from '../../shared/fields';
import { OwnStore } from './own-store';

/** What a species, a class, a subclass or a background says beside its name. Nothing here has to be filled in. */
@Component({
  selector: 'app-invent-choice',
  imports: [NumberField, TextField],
  templateUrl: './invent-choice.html',
  styleUrl: './invent-choice.scss',
})
export class InventChoice {
  readonly kind = input.required<ChoiceKind>();
  readonly choice = model.required<ChoiceContent>();
  protected readonly t = inject(Language).texts;
  protected readonly abilities = ABILITIES;
  protected readonly skills = SKILL_NAMES;
  protected readonly dice = HIT_DICE;
  protected readonly levels = [1, MAX_LEVEL] as const;
  protected readonly counts = [0, SKILL_NAMES.length] as const;
  protected readonly longest = MAX_GAIN;
  protected readonly mostGains = MAX_GAINS;
  private readonly store = inject(OwnStore);
  protected readonly roles = computed(() => this.store.all().filter(({ kind }) => kind === 'role'));
  /** The classes that cast spells, by name. */
  protected readonly casters = computed(() =>
    CASTERS.map((caster) => ({
      caster,
      name: this.roles().find(({ id }) => id === `role.${caster}`)!.name,
    })),
  );
  /** The equipment, one thing per line, as it was typed. */
  protected readonly items = computed(() =>
    this.choice()
      .items.map(({ name, quantity }) => ((quantity ?? 1) > 1 ? `${quantity} ${name}` : name))
      .join('\n'),
  );

  private readonly gainNames = viewChildren<ElementRef<HTMLElement>>('gainName');
  private readonly adder = viewChild<ElementRef<HTMLElement>>('adder');
  private readonly cursorTo = cursor();

  /** Changes a part. */
  protected set(part: Partial<ChoiceContent>): void {
    this.choice.update((choice) => ({ ...choice, ...part }));
  }

  /** Takes something from a list, or leaves it. */
  protected toggle(list: 'saves' | 'abilities' | 'skills', name: string): void {
    const taken = this.choice()[list] as readonly string[];
    const next = taken.includes(name) ? taken.filter((one) => one !== name) : [...taken, name];
    this.set({ [list]: next });
  }

  /** Says which spells it casts, if any. */
  protected setCasting(value: string): void {
    this.set({ casting: (value || null) as Caster | null });
  }

  /** Reads the equipment, one thing per line: “20 bullets” is twenty of them. */
  protected setItems(text: string): void {
    const items = text
      .split('\n')
      .map((line) => /^\s*(\d{1,4})\s+(\S.*)$/u.exec(line) ?? [line, '1', line])
      .map(([, count, name]) => ({
        name: name!.trim().slice(0, MAX_WORDS),
        quantity: Math.min(Number(count), MAX_QUANTITY),
      }))
      .filter(({ name }) => name)
      .slice(0, MAX_KIT);
    this.set({ items });
  }

  /** Adds an empty feature, at the level of the last one. */
  protected addGain(): void {
    const { gains } = this.choice();
    this.set({ gains: [...gains, { level: gains.at(-1)?.level ?? 1, name: '', text: '' }] });
    this.cursorTo(() => this.gainNames().at(-1));
  }

  /** Changes a part of a feature. */
  protected setGain(at: number, part: Partial<Gain>): void {
    const gains = this.choice().gains.map((gain, index) =>
      index === at ? { ...gain, ...part } : gain,
    );
    this.set({ gains });
  }

  /** Takes a feature out. */
  protected removeGain(at: number): void {
    this.set({ gains: this.choice().gains.filter((_, index) => index !== at) });
    this.cursorTo(this.adder);
  }
}
