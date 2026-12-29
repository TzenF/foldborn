import { Location } from '@angular/common';
import {
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { type Campaign, MAX_NAME } from '@rules/campaign';
import { DRAWN, type World, partsOf } from '@rules/worlds';
import { Api, fileUrl } from '../../core/api';
import { CampaignSave, canLeave } from '../../core/autosave';
import { type FileProblem, Files } from '../../core/files';
import { Language } from '../../core/language';
import { Loaded } from '../../core/loaded';
import { nameTab } from '../../core/tab-title';
import { Door } from '../../shared/door';
import { TextField } from '../../shared/fields';
import { LanguageSwitch } from '../../shared/language-switch';
import { Place } from '../../shared/place';
import { Problem } from '../../shared/problem';
import { SaveStatusLine } from '../../shared/save-status';
import { pictureOfWorld, worldLike } from '../../shared/worlds';
import { CampaignBar } from '../campaign/campaign-bar';
import { Moods } from './moods';
import { nameOfWorld } from './names';

/** The page that creates a campaign, and later its settings: its name, its universe, its mood and the language. */
@Component({
  selector: 'app-universe',
  imports: [
    RouterLink,
    CampaignBar,
    Door,
    LanguageSwitch,
    Moods,
    Place,
    Problem,
    SaveStatusLine,
    TextField,
  ],
  templateUrl: './universe.html',
  styleUrl: './universe.scss',
  host: { '[attr.data-world]': 'content().world', '[class.ready]': 'content().ready' },
})
export class UniversePage {
  /** Empty for a new campaign. */
  readonly id = input('');
  protected readonly t = inject(Language).texts;
  /** The landscapes drawn by hand, and the composed one in use, if any. */
  protected readonly worlds = computed(() => {
    const { world } = this.content();
    return partsOf(world) ? [world, ...DRAWN] : DRAWN;
  });
  /** True while the reader looks at every mood. */
  protected readonly choosing = signal(false);
  protected readonly pictureOfWorld = pictureOfWorld;
  protected readonly nameOfWorld = nameOfWorld;
  protected readonly maxName = MAX_NAME;
  protected readonly url = fileUrl;
  protected readonly campaign = new Loaded<Campaign>();
  protected readonly pictureProblem = signal<FileProblem | null>(null);
  private readonly api = inject(Api);
  private readonly files = inject(Files);
  private readonly router = inject(Router);
  protected readonly save = new CampaignSave(this.api, {
    name: '',
    universe: '',
    world: 'medieval',
    imageId: null,
    useImage: false,
    ready: false,
  });
  protected readonly content = this.save.current;
  /** The campaign as it is written now, for its menu; nothing while it is being created. */
  protected readonly written = computed(() => {
    const campaign = this.campaign.value();
    return campaign && this.content().ready ? { ...campaign, ...this.content() } : null;
  });
  protected readonly nameless = computed(() => !this.content().name.trim());

  /** Reads the campaign to change; a new one takes its own address as soon as it is saved. */
  constructor() {
    const location = inject(Location);
    effect(() => {
      if (this.id()) untracked(() => void this.load());
    });
    effect(() => {
      const created = this.save.id();
      if (created && !this.id()) location.replaceState(`/campaigns/${created}/universe`);
    });
    inject(DestroyRef).onDestroy(() => this.save.close());
    // The menu names the tab once there is one, and nothing is known while the campaign is being read.
    const isKnown = computed(() => !this.id() || !!this.campaign.value());
    nameTab(() => (isKnown() && !this.written() ? this.t().newCampaign : null));
  }

  /** Reads the campaign. */
  protected async load(): Promise<void> {
    await this.campaign.load(() => this.api.campaign(this.save.id() || this.id()));
    const campaign = this.campaign.value();
    if (campaign) this.save.read(campaign);
  }

  /** Lets the reader leave once everything is saved. */
  canLeave(): Promise<boolean> {
    return canLeave([this.save], this.t().leaveUnsaved);
  }

  /** Takes the colours and the picture of a landscape; the reader's picture stays available. */
  protected choose(world: World): void {
    this.save.change({ world, useImage: false });
  }

  /** Shows every mood, or goes back to the universe. */
  protected browse(open: boolean): void {
    this.choosing.set(open);
    window.scrollTo(0, 0);
  }

  /** Takes a mood and goes back to the universe. */
  protected take(world: World): void {
    this.choose(world);
    this.browse(false);
  }

  /** Goes back to the picture sent before. */
  protected useOwn(): void {
    this.save.change({ useImage: true });
  }

  /** Uses a picture of the reader, with the colours that suit it best. */
  protected async send(event: Event): Promise<void> {
    const field = event.target as HTMLInputElement;
    const file = field.files?.[0];
    if (!file || !(await this.save.settled())) return;
    const kept = await this.files.addLandscape(this.save.id(), file);
    field.value = '';
    this.pictureProblem.set(typeof kept === 'string' ? kept : null);
    if (typeof kept === 'string') return;
    const [red, green, blue] = kept.color;
    this.save.change({
      imageId: kept.imageId,
      useImage: true,
      world: worldLike(red!, green!, blue!),
    });
  }

  /** Goes on to the players once the campaign exists. */
  protected async next(): Promise<void> {
    if (await this.save.settled())
      await this.router.navigate(['/campaigns', this.save.id(), 'players']);
  }

  /** Puts the campaign in the trash. */
  protected async remove(): Promise<void> {
    if (!window.confirm(this.t().confirmCampaign) || !(await this.save.settled())) return;
    await this.api.throwAway('campaigns', this.save.id());
    await this.router.navigate(['/']);
  }
}
