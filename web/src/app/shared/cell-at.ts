import type { Cell } from '@rules/board';
import type { Frame } from '@rules/fight';

/** Finds the cell under a pointer, for a part of a map drawn as large as possible in the middle of a frame. */
export function cellAt(
  frame: { left: number; top: number; width: number; height: number },
  shown: Pick<Frame, 'width' | 'height'> & Partial<Cell>,
  pointer: { clientX: number; clientY: number },
): Cell {
  const side = Math.min(frame.width / shown.width, frame.height / shown.height);
  const left = frame.left + (frame.width - side * shown.width) / 2;
  const top = frame.top + (frame.height - side * shown.height) / 2;
  return {
    x: (shown.x ?? 0) + Math.floor((pointer.clientX - left) / side),
    y: (shown.y ?? 0) + Math.floor((pointer.clientY - top) / side),
  };
}
