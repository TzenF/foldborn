import { stepIn } from './list-keys';

describe('stepIn', () => {
  /** Presses a key on the second of five lines, or in the search above them. */
  const press = (key: string, at = 1, on: 'button' | 'input' | 'select' = 'button') => {
    const element = document.createElement(on);
    const event = new KeyboardEvent('keydown', { key, cancelable: true });
    let next: number | null = null;
    element.onkeydown = (pressed: KeyboardEvent) => (next = stepIn(pressed, at, 5));
    element.dispatchEvent(event);
    return [next, event.defaultPrevented];
  };

  it('goes up and down a list, and never out of it', () => {
    expect(press('ArrowDown')).toEqual([2, true]);
    expect(press('ArrowUp')).toEqual([0, true]);
    expect(press('ArrowUp', 0)).toEqual([0, true]);
    expect(press('PageDown')).toEqual([4, true]);
    expect(press('Home', 4)).toEqual([0, true]);
  });

  it('enters the list from the search with the down arrow alone', () => {
    expect(press('ArrowDown', 1, 'input')).toEqual([1, true]);
    expect(press('ArrowDown', -1, 'input')).toEqual([0, true]);
    expect(press('ArrowUp', 1, 'input')).toEqual([null, false]);
    expect(press('End', 1, 'input')).toEqual([null, false]);
  });

  it('leaves the other keys, and the other fields, alone', () => {
    expect(press('a')).toEqual([null, false]);
    expect(press('Enter')).toEqual([null, false]);
    expect(press('ArrowDown', 1, 'select')).toEqual([null, false]);
  });
});
