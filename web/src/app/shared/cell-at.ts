import type { Cell } from '@rules/board';
import type { Frame } from '@rules/fight';

type Box = { left: number; top: number; width: number; height: number };
type Shown = Pick<Frame, 'width' | 'height'> & Partial<Cell>;
type Pointer = { clientX: number; clientY: number };

/** Finds the cell under a pointer, for a part of a map drawn as large as possible in the middle of a frame. */
export function cellAt(frame: Box, shown: Shown, pointer: Pointer): Cell {
  const { x, y } = pointAt(frame, shown, pointer);
  return { x: Math.floor(x), y: Math.floor(y) };
}

/** Finds the very point under a pointer, in cells and parts of cells. */
export function pointAt(frame: Box, shown: Shown, pointer: Pointer): Cell {
  const side = Math.min(frame.width / shown.width, frame.height / shown.height);
  const left = frame.left + (frame.width - side * shown.width) / 2;
  const top = frame.top + (frame.height - side * shown.height) / 2;
  return {
    x: (shown.x ?? 0) + (pointer.clientX - left) / side,
    y: (shown.y ?? 0) + (pointer.clientY - top) / side,
  };
}
