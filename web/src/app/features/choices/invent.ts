import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { MAX_NAME, creatureOf } from '@rules/campaign';
import {
  CHOICE_KINDS,
  type Choice,
  type ChoiceContent,
  type ChoiceKind,
  EMPTY_CHOICE,
  EMPTY_SPELL,
  type NewChoice,
  type SpellContent,
} from '@rules/choices';
import { Language } from '../../core/language';
import { TextField } from '../../shared/fields';
import { Problem } from '../../shared/problem';
import { CampaignBar } from '../campaign/campaign-bar';
import { sheetPath } from '../hero/hero-store';
import { InventChoice } from './invent-choice';
import { InventSpell } from './invent-spell';
import { Offers } from './offers';
import { OwnStore } from './own-store';

/** The form where the reader invents a species, a class, a subclass, a background or a spell, or corrects one. */
@Component({
  selector: 'app-invent',
  imports: [CampaignBar, InventChoice, InventSpell, Offers, Problem, RouterLink, TextField],
  providers: [OwnStore],
  templateUrl: './invent.html',
  styleUrl: './invent.scss',
  host: { '[attr.data-world]': 'store.campaign.value()?.world' },
})
export class InventPage {
  readonly id = input.required<string>();
  /** What to invent, or which one to correct. */
  readonly kind = input<string>();
  readonly choiceId = input<string>();
  /** The character it is invented for, and the name already typed. */
  readonly hero = input<string>();
  readonly name = input<string>();
  protected readonly t = inject(Language).texts;
  protected readonly store = inject(OwnStore);
  protected readonly maxName = MAX_NAME;
  /** The one being corrected. */
  protected readonly old = computed(() => {
    const old = this.store.own().find(({ id }) => id === this.choiceId());
    return old?.kind === 'item' ? undefined : old; // a magic item has its own form
  });
  protected readonly what = computed<ChoiceKind | 'spell'>(() => {
    const kind = this.old()?.kind ?? this.kind();
    return kind === 'spell' ? 'spell' : (CHOICE_KINDS.find((one) => one === kind) ?? 'species');
  });
  protected readonly title = computed(() => {
    const { form, create } = this.t().choices;
    const old = this.old();
    return old ? form.correct(old.content.name) : create[this.what()];
  });
  protected readonly choice = signal<ChoiceContent>(EMPTY_CHOICE);
  protected readonly spell = signal<SpellContent>(EMPTY_SPELL);
  protected readonly draft = computed(() =>
    this.what() === 'spell' ? this.spell() : this.choice(),
  );
  /** The choice of the free rules the form was filled in from. */
  protected readonly start = signal<string | null>(null);
  protected readonly starts = computed(() =>
    this.store.all().filter(({ own, kind }) => !own && kind === this.what()),
  );
  /** Where the reader goes back. */
  protected readonly back = computed(() => {
    const id = this.hero();
    if (!id) return ['/campaigns', this.id(), 'choices'];
    // An enemy can be given a spell too.
    const { side = 'hero' } = creatureOf(this.store.campaign.value()?.creatures ?? [], id) ?? {};
    const part = this.what() === 'spell' ? 'spells' : this.what();
    return [...sheetPath(this.id(), { id, side }), 'choices', part];
  });
  private readonly router = inject(Router);
  /** The form as it was when it opened or was kept: anything else would be lost by leaving. */
  private kept = '';

  /** Fills in the form each time the address names something else. */
  constructor() {
    effect(() => {
      this.id();
      this.choiceId();
      this.kind();
      untracked(() => void this.load());
    });
  }

  /** Reads the campaign, then what is to be corrected. */
  protected async load(): Promise<void> {
    await this.store.load(this.id());
    if (this.choiceId() && this.store.campaign.value() && !this.old()) {
      this.store.campaign.problem.set('notFound');
      return;
    }
    const old = this.old();
    const name = (this.name() ?? '').slice(0, MAX_NAME);
    this.choice.set(old && old.kind !== 'spell' ? old.content : { ...EMPTY_CHOICE, name });
    this.spell.set(old?.kind === 'spell' ? old.content : { ...EMPTY_SPELL, name, level: 1 });
    this.start.set(null);
    this.kept = JSON.stringify(this.draft());
  }

  /** Changes the name. */
  protected rename(name: string): void {
    this.choice.update((choice) => ({ ...choice, name }));
    this.spell.update((spell) => ({ ...spell, name }));
  }

  /** Changes the sentence. */
  protected tell(about: string): void {
    this.choice.update((choice) => ({ ...choice, about }));
  }

  /** Fills in the form from a choice of the free rules, or empties it; the name and the sentence stay. */
  protected startFrom(from: Choice | null): void {
    this.start.set(from?.id ?? null);
    this.choice.update(({ name, about }) => {
      if (!from) return { ...EMPTY_CHOICE, name, about };
      const { id: _, kind: __, own: ___, names: ____, ...content } = from;
      // The equipment belongs to the world of the free rules.
      return { ...content, name, about, armor: null, items: [], weapons: [], gold: 0 };
    });
  }

  /** Keeps it, then goes back to where it is chosen. */
  protected async keep(): Promise<void> {
    const draft = this.draft();
    if (!draft.name.trim()) return;
    const choice = { kind: this.what(), content: draft } as NewChoice;
    const kept = await this.store.keep(tidy(choice), this.old()?.id);
    if (!kept) return;
    this.kept = JSON.stringify(this.draft());
    await this.router.navigate(this.back(), {
      queryParams: { hero: null, name: null, fresh: this.hero() ? kept.id : null },
      queryParamsHandling: 'merge',
    });
  }

  /** Lets the reader leave once it is kept, or if they accept to lose it. */
  async canLeave(): Promise<boolean> {
    const isSame = !this.kept || JSON.stringify(this.draft()) === this.kept;
    return isSame || window.confirm(this.t().leaveUnsaved);
  }
}

/** Takes out the lines left empty. */
function tidy(choice: NewChoice): NewChoice {
  if (choice.kind === 'spell' || choice.kind === 'item') return choice;
  const { gains, skills, skillCount } = choice.content;
  return {
    ...choice,
    content: {
      ...choice.content,
      skillCount: Math.min(skillCount, skills.length),
      gains: gains
        .filter(({ name, text }) => name.trim() || text.trim())
        .sort((a, b) => a.level - b.level),
    },
  };
}
