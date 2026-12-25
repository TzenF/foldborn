import { changeView, squareOf, wholeView } from './frame';

describe('the frame of a picture', () => {
  const photo = { width: 400, height: 300 };

  it('takes the largest square in the middle, then a smaller one', () => {
    const view = wholeView(photo);
    expect(squareOf(photo, view)).toEqual({ x: 50, y: 0, side: 300 });
    expect(squareOf(photo, { ...view, zoom: 3 })).toEqual({ x: 150, y: 100, side: 100 });
  });

  it('never goes past the edges, and comes back at once when pulled the other way', () => {
    const far = changeView(photo, wholeView(photo), { zoom: 3, x: -500, y: 900 });
    expect(squareOf(photo, far)).toEqual({ x: 0, y: 200, side: 100 });
    expect(squareOf(photo, changeView(photo, far, { x: far.x + 10 })).x).toBe(10);
    expect(squareOf(photo, changeView(photo, far, { zoom: 1 }))).toEqual({ x: 0, y: 0, side: 300 });
  });
});
