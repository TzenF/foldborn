import type { Square } from '../../../core/files';

/** How a picture is seen through the round window: its zoom, and the point of the picture in the middle. */
export interface View {
  readonly zoom: number;
  readonly x: number;
  readonly y: number;
}
interface Size {
  readonly width: number;
  readonly height: number;
}

/** Shows as much of a picture as possible, from its middle. */
export function wholeView({ width, height }: Size): View {
  return { zoom: 1, x: width / 2, y: height / 2 };
}

/** Finds the square of the picture that is seen; it never goes past the edges. */
export function squareOf({ width, height }: Size, { zoom, x, y }: View): Square {
  const side = Math.min(width, height) / zoom;
  /** Keeps the square inside one dimension. */
  const inside = (middle: number, length: number) =>
    Math.min(Math.max(middle - side / 2, 0), length - side);
  return { x: inside(x, width), y: inside(y, height), side };
}

/** Changes a view, and brings its middle back where the square really is. */
export function changeView(size: Size, view: View, change: Partial<View>): View {
  const wanted = { ...view, ...change };
  const { x, y, side } = squareOf(size, wanted);
  return { zoom: wanted.zoom, x: x + side / 2, y: y + side / 2 };
}
