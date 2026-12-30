import {
  Component,
  type ElementRef,
  computed,
  inject,
  signal,
  viewChild,
  viewChildren,
} from '@angular/core';
import { plain } from '@rules/choices';
import type { Both } from '@rules/foes';
import {
  COMMON_LANGUAGES,
  RARE_LANGUAGES,
  addLanguage,
  languageAt,
  languageRole,
  languagesLeft,
  languagesOn,
  removeLanguage,
} from '@rules/languages';
import { Language } from '../../core/language';
import { cursor } from '../../shared/cursor';
import { ChoiceStore } from './choice-store';
import { NextStep } from './next-step';
import { Written } from './written';

/** The languages of a character: those of D&D to pick, any other to write, and those already on the sheet. */
@Component({
  selector: 'app-language-pick',
  imports: [NextStep, Written],
  templateUrl: './language-pick.html',
  styleUrl: './language-pick.scss',
})
export class LanguagePick {
  private readonly language = inject(Language);
  protected readonly t = this.language.texts;
  protected readonly store = inject(ChoiceStore);
  private readonly field = viewChild.required<ElementRef<HTMLInputElement>>('field');
  private readonly removes = viewChildren<ElementRef<HTMLButtonElement>>('minus');
  private readonly moveTo = cursor();
  protected readonly typed = signal('');
  protected readonly isHidden = computed(() => this.store.hidden().includes('languages'));
  /** The languages found, the common ones first. */
  protected readonly groups = computed(() => {
    const words = plain(this.typed());
    const { common, rare } = this.t().choices.languages;
    if (this.isHidden()) return [];
    return [
      { title: common, all: COMMON_LANGUAGES },
      { title: rare, all: RARE_LANGUAGES },
    ]
      .map(({ title, all }) => ({ title, languages: this.sorted(all, words) }))
      .filter(({ languages }) => languages.length);
  });
  protected readonly held = computed(() => languagesOn(this.store.sheet()));
  protected readonly left = computed(() =>
    this.isHidden() ? 0 : languagesLeft(this.store.sheet(), this.store.chosen()),
  );
  /** The class of the character, when it knows more languages than the others. */
  protected readonly role = computed(() => languageRole(this.store.sheet(), this.store.chosen()));
  /** What was typed, when neither the lists nor the sheet have it. */
  protected readonly invented = computed(() => {
    const name = this.typed().trim();
    const isListed = this.groups().some(({ languages }) =>
      languages.some(({ names }) => names.some((known) => plain(known) === plain(name))),
    );
    return name && !isListed && languageAt(this.store.sheet(), [name]) < 0 ? name : '';
  });

  /** Keeps the languages that match what is typed, in alphabetical order. */
  private sorted(all: readonly Both[], words: string) {
    const said = this.language.code() === 'en' ? 0 : 1;
    return all
      .filter((names) => names.some((name) => plain(name).includes(words)))
      .map((names) => ({ names, name: names[said] }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  /** Tells whether the character speaks a language. */
  protected isHere(names: Both): boolean {
    return languageAt(this.store.sheet(), names) >= 0;
  }

  /** Writes a language on the sheet, or takes it off when it is there. */
  protected toggle(names: Both, name: string): void {
    const at = languageAt(this.store.sheet(), names);
    this.store.apply((sheet) => (at < 0 ? addLanguage(sheet, name) : removeLanguage(sheet, at)));
  }

  /** Writes a language that is in no list. */
  protected write(name: string): void {
    this.store.apply((sheet) => addLanguage(sheet, name));
    this.typed.set('');
    this.moveTo(() => this.field());
  }

  /** Takes a language off the sheet, and leaves the cursor on the next one. */
  protected remove(at: number): void {
    this.store.apply((sheet) => removeLanguage(sheet, at));
    this.moveTo(() => this.removes()[at] ?? this.removes().at(-1) ?? this.field());
  }
}
