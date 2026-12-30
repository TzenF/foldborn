import { Component, computed, inject, input, linkedSignal } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  type Choice,
  type ChoiceKind,
  belongsTo,
  named,
  plain,
  recognised,
  writeName,
} from '@rules/choices';
import { Language } from '../../core/language';
import { ChoiceDetail } from './choice-detail';
import { ChoiceStore } from './choice-store';
import { NextStep } from './next-step';
import { Written } from './written';

/** Chooses a species, a class, a subclass or a background: the list on the left, what it brings on the right. */
@Component({
  selector: 'app-pick',
  imports: [ChoiceDetail, NextStep, RouterLink, Written],
  templateUrl: './pick.html',
  styleUrl: './pick.scss',
})
export class Pick {
  readonly kind = input.required<ChoiceKind>();
  readonly campaignId = input.required<string>();
  readonly heroId = input.required<string>();
  /** The choice the reader has just invented. */
  readonly fresh = input<string>();
  protected readonly t = inject(Language).texts;
  protected readonly store = inject(ChoiceStore);
  /** What is typed in the search, which starts again with each kind. */
  protected readonly typed = linkedSignal({ source: this.kind, computation: () => '' });
  private readonly picked = linkedSignal<string | undefined>(() => this.kind() && this.fresh());
  /** What is written on the sheet. */
  protected readonly current = computed(() => this.store.sheet()[this.kind()]);
  private readonly offered = computed(() => this.store.offered(this.kind()));
  private readonly found = computed(() => {
    const words = plain(this.typed());
    return this.offered().filter(({ names, lineages }) =>
      [...names, ...(lineages?.options.flatMap((one) => one.names) ?? [])].some((name) =>
        plain(name).includes(words),
      ),
    );
  });
  protected readonly yours = computed(() => this.found().filter(({ own }) => own));
  /** Those of the free rules; for a subclass, those of the class of the character come first. */
  protected readonly ready = computed(() => this.found().filter(({ own }) => !own));
  protected readonly fitting = computed(() => this.ready().filter((choice) => this.fits(choice)));
  protected readonly others = computed(() => this.ready().filter((choice) => !this.fits(choice)));
  protected readonly hasReady = computed(() => this.offered().some(({ own }) => !own));
  /** The one being read: the last one picked, else the one on the sheet, else the first that suits. */
  protected readonly shown = computed(() => {
    const all = this.store.all();
    const picked = all.find(({ id }) => id === this.picked());
    if (picked?.kind === this.kind()) return picked;
    // A species told more closely is shown whole, with its question.
    const onSheet = recognised(all, this.kind(), this.current())?.id;
    return (
      all.find(({ id }) => id === onSheet) ??
      this.offered().find((choice) => !choice.own && this.fits(choice)) ??
      this.offered()[0]
    );
  });
  /** What was typed, when neither a choice nor the sheet has this name. */
  protected readonly invented = computed(() => {
    const name = this.typed().trim();
    const isThere = plain(name) === plain(this.current());
    return name && !isThere && !named(this.offered(), this.kind(), name) ? name : '';
  });
  /** The sheet has a name that no list knows, and the reader is not looking for another one. */
  protected readonly isOwnName = computed(
    () =>
      !!this.current().trim() &&
      !this.picked() &&
      !recognised(this.store.all(), this.kind(), this.current()),
  );

  /** Tells whether a subclass belongs to the class of the character; anything else suits everyone. */
  private fits(choice: Choice): boolean {
    const { role } = this.store.chosen();
    const written = this.store.sheet().role;
    return choice.kind !== 'subclass' || !written.trim() || belongsTo(choice, role, written);
  }

  /** Reads what a choice brings. */
  protected pick({ id }: Choice): void {
    this.picked.set(id);
    this.store.forget();
  }

  /** Writes a name that is in no list. */
  protected write(name: string): void {
    this.store.apply((sheet) => writeName(sheet, { kind: this.kind(), name }));
    this.picked.set(undefined);
  }
}
