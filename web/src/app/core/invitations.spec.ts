import {
  DestroyRef,
  Injector,
  createEnvironmentInjector,
  EnvironmentInjector,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { OPENED, fakeInvitations } from '../testing/invitation';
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
    let answer: (invitation: typeof OPENED) => void = () => undefined;
    api.invitation.mockReturnValueOnce(new Promise((resolve) => (answer = resolve)));
    const { invitations } = follow(api);
    await invitations.put('crypt', true);
    answer(OPENED);
    await vi.advanceTimersByTimeAsync(0);
    expect(invitations.now()!.hidden).toBe(true);
  });
});
