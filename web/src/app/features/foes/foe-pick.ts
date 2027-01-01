import {
  Component,
  ElementRef,
  booleanAttribute,
  computed,
  inject,
  input,
  signal,
  viewChildren,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { POWERS, powerText } from '@rules/difficulty';
import { KINDS, MONSTER_KINDS } from '@rules/monsters';
import { type Span, spansIn } from '@rules/words';
import { Language } from '../../core/language';
import { CreatureToken } from '../../shared/creature-token';
import { Marked } from '../search/marked';
import { FoeView } from './foe-view';
import type { Model } from './model';
import { FoeFilters, NewFoeStore } from './new-foe-store';
import { YourFight } from './your-fight';

/** An enemy of the list, with what was typed found in its name or in the other one. */
interface Row {
  readonly model: Model;
  readonly name: readonly Span[];
  readonly otherName: readonly Span[] | null;
}

/** How far the arrow keys go in the list. */
const STEPS: Readonly<Record<string, number>> = {
  ArrowDown: 1,
  ArrowUp: -1,
  PageDown: 8,
  PageUp: -8,
  Home: -Infinity,
  End: Infinity,
};

/** A list of enemies to copy, the one being read, and what it does to the fight. */
@Component({
  selector: 'app-foe-pick',
  imports: [RouterLink, CreatureToken, FoeView, Marked, YourFight],
  templateUrl: './foe-pick.html',
  styleUrl: './foe-pick.scss',
})
export class FoePick {
  readonly models = input.required<readonly Model[]>();
  /** Shows the monsters of the rules, which have filters. */
  readonly isReady = input(false, { transform: booleanAttribute });
  /** Everything is there: an empty list is really empty. */
  readonly isDone = input(true);
  private readonly language = inject(Language);
  protected readonly t = this.language.texts;
  protected readonly store = inject(NewFoeStore);
  protected readonly filters = inject(FoeFilters);
  protected readonly powers = POWERS.map((power) => ({
    value: `${power}`,
    text: powerText(power),
  }));
  protected readonly textOf = powerText;
  protected readonly typed = signal('');
  private readonly picked = signal<string | null>(null);
  private readonly rows = viewChildren<ElementRef<HTMLButtonElement>>('row');
  /** The kinds, in the order of the reader's alphabet. */
  protected readonly kinds = computed(() => {
    const code = this.language.code();
    return MONSTER_KINDS.map((id) => ({ id, name: KINDS[id].all[code === 'en' ? 0 : 1] })).sort(
      (a, b) => a.name.localeCompare(b.name, code),
    );
  });
  /** The powers shown: up to the level of the group until the reader chooses. */
  protected readonly power = computed(
    () => this.filters.power() ?? (this.store.level() === null ? 'all' : 'upTo'),
  );
  /** Every enemy whose name holds what was typed. */
  private readonly named = computed((): readonly Row[] =>
    this.models().flatMap((model) => {
      const name = spansIn(model.name, this.typed());
      const otherName = name ? null : spansIn(model.otherName, this.typed());
      return name || otherName ? [{ model, name: name ?? [], otherName }] : [];
    }),
  );
  protected readonly found = computed(() =>
    this.isReady() ? this.named().filter(({ model }) => this.isWanted(model)) : this.named(),
  );
  /** How many names the filters leave out, once something was typed. */
  protected readonly left = computed(() =>
    this.typed().trim() ? this.named().length - this.found().length : 0,
  );
  protected readonly shown = computed(
    () => (this.found().find(({ model }) => model.id === this.picked()) ?? this.found()[0])?.model,
  );

  /** Reads an enemy. */
  protected pick({ id }: Model): void {
    this.picked.set(id);
  }

  /** Takes the filters away: every kind, every power. */
  protected showAll(): void {
    this.filters.kind.set('');
    this.filters.power.set('all');
  }

  /** Goes through the list with the arrow keys, from the search too. */
  protected step(event: KeyboardEvent): void {
    const by = STEPS[event.key];
    const isInList = event.target instanceof HTMLButtonElement;
    const isSearch = event.target instanceof HTMLInputElement && event.key === 'ArrowDown';
    if (!by || !(isInList || isSearch)) return;
    event.preventDefault();
    const found = this.found();
    const at = found.findIndex(({ model }) => model === this.shown());
    const next = isInList ? Math.max(0, Math.min(found.length - 1, at + by)) : at;
    const row = found[next];
    if (!row) return;
    this.pick(row.model);
    this.rows()[next]?.nativeElement.focus();
  }

  /** Tells whether the filters let an enemy through. */
  private isWanted({ kind, sheet }: Model): boolean {
    const wanted = this.filters.kind();
    if (wanted && kind !== wanted) return false;
    const power = this.power();
    if (power === 'all') return true;
    if (power === 'upTo') return sheet.power! <= (this.store.level() ?? Infinity);
    return `${sheet.power}` === power;
  }
}
