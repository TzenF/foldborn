import { Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  type SpellChoice,
  addSpell,
  allSpells,
  canCast,
  isOffered,
  plain,
  spellCountHint,
  spellHint,
  spellOn,
} from '@rules/choices';
import { SPELL_LEVELS, removeLine } from '@rules/sheet';
import { Language } from '../../core/language';
import { HeroStore } from '../hero/hero-store';
import { ChoiceStore } from './choice-store';
import { NextStep } from './next-step';
import { Written } from './written';

/** Every spell, those the character can take first, and those already on the sheet. */
@Component({
  selector: 'app-spell-pick',
  imports: [NextStep, RouterLink, Written],
  templateUrl: './spell-pick.html',
  styleUrl: './spell-pick.scss',
})
export class SpellPick {
  readonly campaignId = input.required<string>();
  readonly heroId = input.required<string>();
  /** The spell the reader has just invented. */
  readonly fresh = input<string>();
  private readonly language = inject(Language);
  protected readonly t = this.language.texts;
  protected readonly store = inject(ChoiceStore);
  protected readonly hero = inject(HeroStore);
  protected readonly levels = Array.from({ length: SPELL_LEVELS + 1 }, (_, level) => level);
  protected readonly typed = signal('');
  private readonly ready = signal<typeof import('@rules/ready-spells') | null>(null);
  /** The spells this campaign offers; null until the list has come. */
  protected readonly spells = computed(() => {
    const ready = this.ready();
    if (!ready) return null;
    const all = allSpells(ready.readySpells(this.language.code()), this.store.own());
    return all.filter((spell) => isOffered(spell, this.store.hidden()));
  });
  protected readonly total = computed(() => this.spells()?.length ?? 0);
  /** The classes that cast spells, those of the reader included. */
  protected readonly roles = computed(() =>
    this.store.all().filter(({ kind, own, casting }) => kind === 'role' && (own || casting)),
  );
  /** The class whose spells are shown: the one of the character, if it casts. */
  protected readonly role = linkedSignal(() => {
    const { role } = this.store.chosen();
    return role && this.roles().includes(role) ? role.id : '';
  });
  /** `all`, one level, or `upTo` for those the character can take now. */
  protected readonly level = linkedSignal(() => (this.store.magic() ? 'upTo' : 'all'));
  protected readonly found = computed(() => {
    const words = plain(this.typed());
    const role = this.roles().find(({ id }) => id === this.role());
    const level = this.level();
    const highest = this.store.magic()?.highest ?? SPELL_LEVELS;
    const isCaster = !!this.store.magic()?.cantrips;
    return (this.spells() ?? []).filter(
      (spell) =>
        spell.names.some((name) => plain(name).includes(words)) &&
        (!role || !spell.roles.length || canCast(spell, role)) &&
        (level === 'all' ||
          (level === 'upTo'
            ? spell.level <= highest && (spell.level > 0 || isCaster)
            : spell.level === Number(level))),
    );
  });
  private readonly picked = linkedSignal<string | undefined>(() => this.fresh());
  protected readonly shown = computed(() => {
    const found = this.found();
    return (this.spells() ?? []).find(({ id }) => id === this.picked()) ?? found[0];
  });
  protected readonly isHere = computed(() => {
    const spell = this.shown();
    return !!spell && spellOn(this.store.sheet(), spell) >= 0;
  });
  /** The spells of the sheet, by level, with their place in it. */
  protected readonly held = computed(() =>
    this.store
      .sheet()
      .spells.map((spell, at) => ({ spell, at }))
      .sort((a, b) => a.spell.level - b.spell.level || a.spell.name.localeCompare(b.spell.name)),
  );
  /** What the rules allow, in one sentence. */
  protected readonly allowed = computed(() => {
    const { role } = this.store.chosen();
    const magic = this.store.magic();
    if (!role || !magic) return '';
    const level = this.store.sheet().level ?? 1;
    return this.t().choices.spells.allowed(role.name, level, magic.prepared, magic.cantrips);
  });
  /** What leaves the rules about the spell shown, or about how many there are. */
  protected readonly hint = computed(() => {
    const spell = this.shown();
    const { role } = this.store.chosen();
    return spell ? spellHint(this.store.sheet(), spell, role) : null;
  });
  protected readonly countHint = computed(() =>
    spellCountHint(this.store.sheet(), this.store.chosen().role),
  );

  /** Brings the list of spells, too heavy to come with the page. */
  constructor() {
    void import('@rules/ready-spells').then((ready) => this.ready.set(ready));
  }

  /** Reads a spell. */
  protected pick({ id }: SpellChoice): void {
    this.picked.set(id);
    this.store.forget();
  }

  /** Tells whether a spell asks for concentration, in one language or the other. */
  protected isKept({ duration }: SpellChoice): boolean {
    return plain(duration).startsWith('concentration');
  }

  /** Writes the spell on the sheet, complete. The next one shown stays the same: it can be read again. */
  protected add(spell: SpellChoice): void {
    this.picked.set(spell.id);
    this.store.apply((sheet) => addSpell(sheet, spell));
  }

  /** Takes a spell off the sheet. */
  protected remove(at: number): void {
    this.store.apply((sheet) => removeLine(sheet, 'spells', at));
  }
}
