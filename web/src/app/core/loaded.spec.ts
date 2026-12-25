import { HttpErrorResponse } from '@angular/common/http';
import { Loaded } from './loaded';

describe('Loaded', () => {
  it('keeps the result, then tells an absence from a failure', async () => {
    const loaded = new Loaded<number>();
    await loaded.load(async () => 4);
    expect(loaded.value()).toBe(4);
    await loaded.load(() => Promise.reject(new HttpErrorResponse({ status: 404 })));
    expect(loaded.problem()).toBe('notFound');
    await loaded.load(() => Promise.reject(new HttpErrorResponse({ status: 502 })));
    expect(loaded.problem()).toBe('failed');
  });
});
