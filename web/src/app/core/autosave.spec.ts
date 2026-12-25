import { HttpErrorResponse } from '@angular/common/http';
import { EMPTY_SHEET } from '@rules/sheet';
import { BRANN } from '../testing/samples';
import type { Api } from './api';
import { CreatureSave, canLeave } from './autosave';

describe('CreatureSave', () => {
  const api = { addCreature: vi.fn(), saveCreature: vi.fn<Api['saveCreature']>() };
  const start = { ...BRANN, id: '', name: '' };

  /** Starts editing a creature. */
  const edit = (creature = BRANN) => new CreatureSave(api as unknown as Api, 'mill', creature);

  beforeEach(() => {
    vi.useFakeTimers();
    api.addCreature.mockReset().mockResolvedValue({ ...BRANN, version: 1 });
    api.saveCreature.mockReset().mockImplementation(async (_, version) => ({
      version: version + 1,
    }));
  });
  afterEach(() => vi.useRealTimers());

  it('gathers what is typed quickly into one save', async () => {
    const save = edit();
    for (const name of ['B', 'Br', 'Bra']) save.change({ name });
    expect(save.status()).toBe('saving');
    await vi.runAllTimersAsync();
    expect(api.saveCreature).toHaveBeenCalledOnce();
    expect(api.saveCreature.mock.lastCall![2].name).toBe('Bra');
    expect(save.savedAt()).not.toBeNull();
  });

  it('sends at once when the reader leaves', async () => {
    const save = edit();
    save.change({ player: 'Sam' });
    expect(await save.settled()).toBe(true);
    expect(api.saveCreature.mock.lastCall![2].player).toBe('Sam');
  });

  it('waits for a name before adding someone, then never adds them twice', async () => {
    const save = edit(start);
    save.change({ player: 'Sam' });
    await vi.runAllTimersAsync();
    expect(save.status()).toBe('nameless');
    expect(api.addCreature).not.toHaveBeenCalled();
    api.saveCreature.mockRejectedValueOnce(new HttpErrorResponse({ status: 502 }));
    save.change({ name: 'Wren' });
    await vi.advanceTimersByTimeAsync(500);
    expect(save.status()).toBe('failed');
    expect(save.current().player).toBe('Sam');
    await vi.runAllTimersAsync();
    expect(save.status()).toBe('saved');
    expect(save.id()).toBe('brann');
    expect(api.addCreature).toHaveBeenCalledOnce();
    save.change({ sheet: { ...EMPTY_SHEET, level: 5 } });
    await vi.runAllTimersAsync();
    expect(api.saveCreature.mock.calls.map(([, version]) => version)).toEqual([1, 1, 2]);
  });

  it('stops when another window changed or threw away the creature', async () => {
    api.saveCreature.mockRejectedValue(new HttpErrorResponse({ status: 409 }));
    const save = edit();
    save.change({ name: 'Bran' });
    await vi.runAllTimersAsync();
    save.change({ name: 'Brann' });
    await vi.runAllTimersAsync();
    expect(save.status()).toBe('outdated');
    expect(api.saveCreature).toHaveBeenCalledOnce();
  });
});

describe('canLeave', () => {
  it('asks only when something is not saved', async () => {
    const ask = vi.spyOn(window, 'confirm').mockReturnValue(false);
    expect(await canLeave([{ settled: async () => true }], '?')).toBe(true);
    expect(ask).not.toHaveBeenCalled();
    expect(
      await canLeave([{ settled: async () => true }, { settled: async () => false }], '?'),
    ).toBe(false);
  });
});
