import { storageOf } from './storage';

describe('storageOf', () => {
  it('finds the memory of the browser', () => {
    expect(storageOf(window)).toBe(localStorage);
  });

  it('does without it when the settings of the reader refuse it', () => {
    const closed = {
      get localStorage(): Storage {
        throw new DOMException('Refused', 'SecurityError');
      },
    };
    expect(storageOf(closed as Window)).toBeNull();
    expect(storageOf(null)).toBeNull();
  });
});
