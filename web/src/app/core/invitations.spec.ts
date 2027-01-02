import {
  DestroyRef,
  Injector,
  createEnvironmentInjector,
  EnvironmentInjector,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { OPENED, fakeInvitations } from '../testing/invitation';
import { INN, LETTER, MIRA, TRUTH } from '../testing/samples';
import { Api } from './api';
import { Invitations } from './invitations';

describe('Invitations', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  /** Opens a page that follows the invitation. */
  function follow(api: ReturnType<typeof fakeInvitations>) {
    TestBed.configureTestingModule({ providers: [{ provide: Api, useValue: api }] });
    const invitations = TestBed.inject(Invitations);
    const page = createEnvironmentInjector([], TestBed.inject(EnvironmentInjector));
    invitations.follow((page as Injector).get(DestroyRef));
    return { invitations, page };
  }

  it('is read again and again, until the page closes', async () => {
    const api = fakeInvitations(OPENED);
    const { invitations, page } = follow(api);
    await vi.advanceTimersByTimeAsync(0);
    expect(invitations.now()).toEqual(OPENED);
    api.set({ ...OPENED, screens: 3 });
    await vi.advanceTimersByTimeAsync(1600);
    expect(invitations.now()!.screens).toBe(3);
    page.destroy();
    const { length } = api.invitation.mock.calls;
    await vi.advanceTimersByTimeAsync(5000);
    expect(api.invitation.mock.calls).toHaveLength(length);
  });

  it('keeps what it knows when the server does not answer', async () => {
    const api = fakeInvitations(OPENED);
    const { invitations } = follow(api);
    await vi.advanceTimersByTimeAsync(0);
    api.invitation.mockRejectedValue(new Error('gone'));
    await vi.advanceTimersByTimeAsync(1600);
    expect(invitations.now()).toEqual(OPENED);
  });

  it('ignores an answer older than the last change', async () => {
    const api = fakeInvitations(OPENED);
    let answer: (value: Awaited<ReturnType<Api['invitation']>>) => void = () => undefined;
    api.invitation.mockReturnValueOnce(new Promise((resolve) => (answer = resolve)));
    const { invitations } = follow(api);
    await invitations.put('crypt', true);
    answer({ invitation: OPENED, showing: { handout: null, shop: null, screens: 0 } });
    await vi.advanceTimersByTimeAsync(0);
    expect(invitations.now()!.hidden).toBe(true);
  });

  it('shows a letter on the linked screens, and gives it up for the map', async () => {
    const api = fakeInvitations(OPENED);
    api.link(2);
    const { invitations } = follow(api);
    await invitations.show(LETTER);
    expect(api.show).toHaveBeenCalledExactlyOnceWith({ handoutId: 'letter' });
    expect(invitations.showing()).toEqual({ handout: LETTER, shop: null, screens: 2 });
    expect(invitations.here()).toBeNull();
    await invitations.put('crypt');
    expect(invitations.showing().handout).toBeNull();
  });

  it('shows it here when no screen is linked, until it is taken off', async () => {
    const api = fakeInvitations();
    const { invitations } = follow(api);
    await invitations.show(LETTER);
    const { text, imageId } = LETTER;
    expect(invitations.here()).toEqual({ kind: 'handout', handout: { text, imageId } });
    await invitations.withdraw();
    expect(invitations.here()).toBeNull();
    expect(invitations.showing().handout).toBeNull();
  });

  it('shows a shop in the same way, without what the players must not know', async () => {
    const api = fakeInvitations();
    const { invitations } = follow(api);
    await invitations.showShop(INN, MIRA);
    expect(api.show).toHaveBeenCalledExactlyOnceWith({ shopId: 'inn' });
    expect(invitations.instead()!.name).toBe('The forge');
    const seen = JSON.stringify(invitations.here());
    expect(seen).toContain(TRUTH.seen);
    expect(seen).not.toContain(TRUTH.name);
    expect(seen).not.toContain('It smells');
    await invitations.withdraw();
    expect(invitations.here()).toBeNull();
    expect(invitations.instead()).toBeNull();
  });

  it('says when it could not be shown, and shows nothing here', async () => {
    const api = fakeInvitations();
    api.show.mockRejectedValue(new Error('gone'));
    const { invitations } = follow(api);
    await invitations.show(LETTER);
    expect(invitations.showFailed()).toBe(true);
    expect(invitations.here()).toBeNull();
  });
});
