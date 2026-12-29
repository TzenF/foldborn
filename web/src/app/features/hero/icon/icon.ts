import {
  Component,
  ElementRef,
  computed,
  effect,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { COLORS, type Color, FIGURES, type Figure } from '@rules/campaign';
import { type FileProblem, Files } from '../../../core/files';
import { CreatureToken } from '../../../shared/creature-token';
import { GROUNDS } from '../../../shared/pawn';
import { Problem } from '../../../shared/problem';
import { SaveStatusLine } from '../../../shared/save-status';
import { CampaignBar } from '../../campaign/campaign-bar';
import { HeroPage } from '../hero-page';
import { HeroStore } from '../hero-store';
import { type View, changeView, squareOf, wholeView } from './frame';

const WINDOW = 420;
const STEPS: Record<string, readonly [number, number]> = {
  ArrowLeft: [-20, 0],
  ArrowRight: [20, 0],
  ArrowUp: [0, -20],
  ArrowDown: [0, 20],
};

/** The page that chooses what a player or an enemy looks like on the map. The sheet has no say in it. */
@Component({
  selector: 'app-icon',
  imports: [CampaignBar, RouterLink, CreatureToken, Problem, SaveStatusLine],
  providers: [HeroStore],
  templateUrl: './icon.html',
  styleUrl: './icon.scss',
})
export class IconPage extends HeroPage {
  /** The page to go back to: the players being added, or else the sheet. */
  readonly from = input<string>();
  protected readonly figures = FIGURES;
  protected readonly colors = COLORS;
  protected readonly grounds = GROUNDS;
  protected readonly window = WINDOW;
  protected readonly picture = signal<ImageBitmap | null>(null);
  protected readonly view = signal<View>({ zoom: 1, x: 0, y: 0 });
  protected readonly problem = signal<FileProblem | null>(null);
  protected readonly busy = signal(false);
  private readonly files = inject(Files);
  private readonly router = inject(Router);
  private readonly canvas = viewChild<ElementRef<HTMLCanvasElement>>('canvas');
  private readonly preview = viewChild<ElementRef<HTMLCanvasElement>>('preview');
  /** The players may read the tab: it never names an enemy, nor someone the game master plays. */
  protected readonly tab = computed(() => {
    const hero = this.store.hero();
    if (!hero?.name) return '';
    return hero.side === 'hero' ? this.t().sheet.iconOf(hero.name) : this.t().pages.tabs[hero.side];
  });
  private grabbed: { x: number; y: number } | null = null;

  /** Draws the picture again each time it is moved. */
  constructor() {
    super();
    effect(() => {
      const picture = this.picture();
      if (!picture) return;
      const { x, y, side } = squareOf(picture, this.view());
      for (const canvas of [this.canvas(), this.preview()]) {
        const { width } = canvas?.nativeElement ?? { width: 0 };
        const brush = canvas?.nativeElement.getContext('2d');
        brush?.clearRect(0, 0, width, width);
        brush?.drawImage(picture, x, y, side, side, 0, 0, width, width);
      }
    });
  }

  /** Leads back to where the reader comes from. */
  protected backTo(): string[] {
    return this.from() === 'players'
      ? ['/campaigns', this.id(), 'players']
      : ['/campaigns', this.id(), this.side() === 'foe' ? 'foes' : 'heroes', this.heroId()];
  }

  /** Wears a silhouette. */
  protected wear(figure: Figure): void {
    this.store.change({ figure, imageId: null });
  }

  /** Changes the colour behind the silhouette. */
  protected paint(color: Color): void {
    this.store.change({ color });
  }

  /** Opens a picture of the reader, or says why it cannot. */
  protected async choose(event: Event): Promise<void> {
    const field = event.target as HTMLInputElement;
    const file = field.files?.[0];
    if (!file) return;
    const picture = await this.files.open(file);
    field.value = '';
    this.problem.set(picture === 'notPicture' ? picture : null);
    if (picture === 'notPicture') return;
    this.view.set(wholeView(picture));
    this.picture.set(picture);
  }

  /** Takes hold of the picture. */
  protected grab(event: PointerEvent): void {
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
    this.grabbed = { x: event.clientX, y: event.clientY };
  }

  /** Moves the picture with the pointer. */
  protected drag(event: PointerEvent): void {
    if (!this.grabbed) return;
    const { width } = (event.currentTarget as HTMLElement).getBoundingClientRect();
    this.move(this.grabbed.x - event.clientX, this.grabbed.y - event.clientY, width);
    this.grabbed = { x: event.clientX, y: event.clientY };
  }

  /** Lets the picture go. */
  protected drop(): void {
    this.grabbed = null;
  }

  /** Moves the picture with the arrow keys. */
  protected step(event: KeyboardEvent): void {
    const step = STEPS[event.key];
    if (!step) return;
    event.preventDefault();
    this.move(...step, WINDOW);
  }

  /** Looks closer, or from further away. */
  protected zoom(event: Event): void {
    const zoom = (event.target as HTMLInputElement).valueAsNumber;
    this.view.update((view) => changeView(this.picture()!, view, { zoom }));
  }

  /** Keeps the piece of the picture seen through the window, and goes back. */
  protected async keep(): Promise<void> {
    const picture = this.picture();
    if (!picture || this.busy()) return;
    this.busy.set(true);
    const kept = await this.files.addIcon(this.id(), picture, squareOf(picture, this.view()));
    this.busy.set(false);
    this.problem.set(typeof kept === 'string' ? kept : null);
    if (typeof kept === 'string') return;
    this.store.change({ imageId: kept.id });
    await this.router.navigate(this.backTo(), { queryParamsHandling: 'preserve' });
  }

  /** Moves the view by some pixels of a window of a given width. */
  private move(x: number, y: number, width: number): void {
    const picture = this.picture();
    if (!picture) return;
    this.view.update((view) => {
      const scale = squareOf(picture, view).side / width;
      return changeView(picture, view, { x: view.x + x * scale, y: view.y + y * scale });
    });
  }
}
