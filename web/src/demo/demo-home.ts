import { Component, ElementRef, computed, inject, viewChild } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { CAMPAIGN_ID, CAVE_ID } from '@demo/addresses';
import type { Creature } from '@rules/campaign';
import type { World } from '@rules/worlds';
import { Language } from '../app/core/language';
import { writeTab } from '../app/core/tab-title';
import { CreatureDialog } from '../app/shared/creature-dialog';
import { Door } from '../app/shared/door';
import { LanguageSwitch } from '../app/shared/language-switch';
import { Source } from '../app/shared/source';
import { DEMO_TEXTS } from './demo-texts';
import { DemoStore } from './demo-store';

/** The first page of the online demo: it says what Foldborn is, and leads straight into a fight already begun. */
@Component({
  selector: 'app-demo-home',
  imports: [RouterLink, CreatureDialog, Door, LanguageSwitch, Source],
  templateUrl: './demo-home.html',
  styleUrl: './demo-home.scss',
})
export class DemoHome {
  protected readonly language = inject(Language);
  protected readonly demo = inject(DemoStore);
  protected readonly t = computed(() => DEMO_TEXTS[this.language.code()]);
  protected readonly code = 'https://github.com/TzenF/foldborn';
  protected readonly look = { world: 'sea' as World, imageId: null, useImage: false };
  protected readonly campaign = `/campaigns/${CAMPAIGN_ID}`;
  protected readonly fight = `${this.campaign}/maps/${CAVE_ID}/fight`;
  protected readonly table = `/table/${CAVE_ID}`;
  private readonly router = inject(Router);
  private readonly dialog = viewChild.required(CreatureDialog);
  private readonly things = viewChild.required<ElementRef<HTMLElement>>('things');

  /** Says in the tab what Foldborn is. */
  constructor() {
    writeTab(() => this.language.texts().homeTab);
  }

  /** Asks who the new character is. */
  protected create(): void {
    this.dialog().open(CAMPAIGN_ID, 'hero');
  }

  /** Opens the sheet of the new character, where the lists are. */
  protected open({ id }: Creature): void {
    void this.router.navigateByUrl(`${this.campaign}/heroes/${id}`);
  }

  /** Goes down to the three things to try. */
  protected goDown(): void {
    const isCalm = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    this.things().nativeElement.scrollIntoView?.({ behavior: isCalm ? 'auto' : 'smooth' });
  }
}
