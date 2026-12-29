import { Component, computed, effect, inject, input, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { Campaign } from '@rules/campaign';
import { notesOn } from '@rules/cast';
import { lastTime, learnedIn, leftoversOf } from '@rules/clues';
import { Api } from '../../core/api';
import { FoundPlace } from '../../core/found-place';
import { Language, daysOf, today } from '../../core/language';
import { Loaded } from '../../core/loaded';
import { Problem } from '../../shared/problem';
import { pictureOf } from '../../shared/worlds';
import { CampaignBar } from '../campaign/campaign-bar';

/** What happened the last time, to tell before the chapter starts; the notes of that day stay apart, for the game master. */
@Component({
  selector: 'app-last-time',
  imports: [RouterLink, CampaignBar, Problem],
  templateUrl: './last-time.html',
  styleUrl: './last-time.scss',
  host: { '[attr.data-world]': 'campaign.value()?.world' },
})
export class LastTimePage {
  readonly id = input.required<string>();
  /** The chapter about to start. */
  readonly chapterId = input.required<string>();
  private readonly language = inject(Language);
  protected readonly t = this.language.texts;
  protected readonly pictureOf = pictureOf;
  /** Opens the chapter on the field of its date. */
  protected readonly found = inject(FoundPlace);
  protected readonly campaign = new Loaded<Campaign>();
  private readonly chapters = computed(() => this.campaign.value()?.chapters ?? []);
  protected readonly next = computed(() =>
    this.chapters().find(({ id }) => id === this.chapterId()),
  );
  /** The chapter to tell. */
  protected readonly last = computed(() => lastTime(this.chapterId(), this.chapters(), today()));
  private readonly date = computed(() =>
    [...(this.last()?.dates ?? [])]
      .filter((date) => date <= today())
      .sort()
      .at(-1),
  );
  protected readonly day = computed(() => {
    const date = this.date();
    return date ? this.language.day(date) : '';
  });
  protected readonly chosen = computed(() =>
    this.last()?.choices.find(({ taken, text }) => taken && text),
  );
  protected readonly learned = computed(() =>
    this.last() ? learnedIn(this.last()!.id, this.chapters()) : [],
  );
  protected readonly notes = computed(() => {
    const date = this.date();
    return date ? notesOn(this.campaign.value()!.creatures, daysOf(date)) : [];
  });
  protected readonly left = computed(() =>
    leftoversOf(this.chapterId(), this.chapters(), today()).flatMap(({ clues }) => clues),
  );
  private readonly api = inject(Api);

  /** Reads the story named by the address. */
  constructor() {
    effect(() => {
      this.id();
      this.chapterId();
      untracked(() => void this.load());
    });
  }

  /** Reads the campaign, and checks that the chapter is there. */
  protected async load(): Promise<void> {
    await this.campaign.load(() => this.api.campaign(this.id()));
    if (!this.campaign.problem() && !this.next()) this.campaign.problem.set('notFound');
  }
}
