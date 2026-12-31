import {
  Component,
  ElementRef,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { type Cell, MAX_SIDE } from '@rules/board';
import { MAX_NAME } from '@rules/campaign';
import { type Part, columnsFor, columnsIn, nameIn, rowsFor } from '@rules/picture';
import type { MapPlace } from '@rules/places';
import { Api } from '../../core/api';
import { Files } from '../../core/files';
import { Language } from '../../core/language';
import { pointAt } from '../../shared/cell-at';
import { Stepper } from '../../shared/stepper';

/** How many cells across are tried first, when the name of the file does not say it. */
const COLUMNS = 24;
/** The shortest side of the frame, as a share of the picture. */
const LEAST = 0.1;
/** How wide a picture is in the units of the lines drawn over it. */
const UNITS = 2_700;
/** What an arrow key moves a corner by, in the same units; ten times more with Shift. */
const STEP = 5;
const ARROWS: Record<string, Cell> = {
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
  ArrowUp: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
};

/** Where the grid is laid on a picture of the reader, before the map is made from it. */
@Component({
  selector: 'app-own-picture',
  imports: [Stepper],
  templateUrl: './own-picture.html',
  styleUrl: './own-picture.scss',
})
export class OwnPicture {
  readonly campaignId = input.required<string>();
  readonly place = input.required<MapPlace>();
  readonly file = input.required<File>();
  /** The same file, once opened. */
  readonly picture = input.required<ImageBitmap>();
  /** The map was made: here is what it is called in the addresses. */
  readonly made = output<string>();
  protected readonly t = inject(Language).texts;
  protected readonly maxName = MAX_NAME;
  protected readonly address = signal('');
  /** The size of the lines and of the corners, whatever the one of the picture. */
  protected readonly unit = computed(
    () => Math.max(this.picture().width, this.picture().height) / UNITS,
  );
  private readonly framed = signal<Part | null>(null);
  /** What is kept of the picture: all of it, until a corner is moved. */
  protected readonly part = computed<Part>(
    () =>
      this.framed() ?? { x: 0, y: 0, width: this.picture().width, height: this.picture().height },
  );
  /** The corners of the frame: top left, top right, bottom left, bottom right. */
  protected readonly corners = computed(() => {
    const { x, y, width, height } = this.part();
    return [0, 1, 2, 3].map((at) => ({
      x: x + (at % 2) * width,
      y: y + Math.floor(at / 2) * height,
    }));
  });
  /** How many cells across the reader asked for; nothing until then. */
  protected readonly wanted = signal<number | null>(null);
  protected readonly columns = computed(() =>
    columnsFor(this.wanted() ?? columnsIn(this.file().name) ?? COLUMNS, this.part()),
  );
  protected readonly rows = computed(() => rowsFor(this.columns() ?? COLUMNS, this.part()));
  protected readonly limits = computed(() => ({
    min: columnsFor(1, this.part()) ?? 1,
    max: columnsFor(MAX_SIDE, this.part()) ?? MAX_SIDE,
  }));
  protected readonly called = computed(() => nameIn(this.file().name));
  /** Everything around the frame, which is not kept. */
  protected readonly margins = computed(() => {
    const { x, y, width, height } = this.part();
    const picture = this.picture();
    return (
      `M0 0h${picture.width}v${picture.height}h${-picture.width}z` +
      `M${x} ${y}v${height}h${width}v${-height}z`
    );
  });
  protected readonly grid = computed(() => {
    const { x, y, width, height } = this.part();
    const [columns, rows] = [this.columns() ?? 0, this.rows()];
    /** Lists where the lines go, from one side to the other, without the sides themselves. */
    const steps = (count: number, from: number, length: number) =>
      Array.from({ length: Math.max(count - 1, 0) }, (_, at) => from + ((at + 1) * length) / count);
    if (!columns) return '';
    return [
      ...steps(columns, x, width).map((left) => `M${left} ${y}v${height}`),
      ...steps(rows, y, height).map((top) => `M${x} ${top}h${width}`),
    ].join('');
  });
  protected readonly busy = signal(false);
  protected readonly failed = signal(false);
  /** The corner under the pointer, while it is held. */
  protected grabbed: number | null = null;
  private readonly sheet = viewChild.required<ElementRef<SVGSVGElement>>('sheet');
  private readonly api = inject(Api);
  private readonly files = inject(Files);

  /** Shows the file, and starts again from the whole picture when another one is chosen. */
  constructor() {
    effect((onCleanup) => {
      const address = URL.createObjectURL(this.file());
      this.address.set(address);
      this.framed.set(null);
      this.wanted.set(null);
      onCleanup(() => URL.revokeObjectURL(address));
    });
  }

  /** Takes a corner of the frame. */
  protected grab(event: PointerEvent, corner: number): void {
    if (event.button !== 0) return;
    this.sheet().nativeElement.setPointerCapture(event.pointerId);
    this.grabbed = corner;
  }

  /** Moves the corner that is held. */
  protected follow(event: PointerEvent): void {
    if (this.grabbed === null) return;
    const box = this.sheet().nativeElement.getBoundingClientRect();
    this.move(this.grabbed, pointAt(box, this.picture(), event));
  }

  /** Moves a corner with the arrow keys. */
  protected type(event: KeyboardEvent, corner: number): void {
    const step = ARROWS[event.key];
    if (!step) return;
    event.preventDefault();
    const by = STEP * this.unit() * (event.shiftKey ? 10 : 1);
    const { x, y } = this.corners()[corner]!;
    this.move(corner, { x: x + step.x * by, y: y + step.y * by });
  }

  /** Cuts the picture along the grid, and makes the map. */
  protected async create(event: Event, name: string): Promise<void> {
    event.preventDefault();
    const [width, height] = [this.columns(), this.rows()];
    if (this.busy() || !width) return;
    this.busy.set(true);
    this.failed.set(false);
    try {
      const pieces = await this.files.cut(this.picture(), this.part(), width, height);
      const picture = { name: name.trim(), place: this.place(), width, height, pieces };
      this.made.emit((await this.api.addPicture(this.campaignId(), picture)).id);
    } catch {
      this.failed.set(true);
      this.busy.set(false);
    }
  }

  /** Puts a corner somewhere on the picture; the opposite one stays where it is. */
  private move(corner: number, to: Cell): void {
    const { width, height } = this.picture();
    const fixed = this.corners()[3 - corner]!;
    /** Keeps one side of the frame on the picture, and long enough. */
    const side = (wanted: number, other: number, length: number, isFirst: boolean) =>
      isFirst
        ? Math.min(Math.max(wanted, 0), other - length * LEAST)
        : Math.max(Math.min(wanted, length), other + length * LEAST);
    const x = side(to.x, fixed.x, width, corner % 2 === 0);
    const y = side(to.y, fixed.y, height, corner < 2);
    this.framed.set({
      x: Math.min(x, fixed.x),
      y: Math.min(y, fixed.y),
      width: Math.abs(fixed.x - x),
      height: Math.abs(fixed.y - y),
    });
  }
}
