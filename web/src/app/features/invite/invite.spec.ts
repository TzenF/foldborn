import { Component, type Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import type { Invitation } from '@rules/invitation';
import { sceneOf } from '@rules/fight';
import { playersView } from '@rules/players-view';
import { Api } from '../../core/api';
import { Invitations } from '../../core/invitations';
import { OPENED, fakeInvitations } from '../../testing/invitation';
import { byId, settle } from '../../testing/page';
import { BRANN, CRYPT, LETTER, MILL, SKELETON } from '../../testing/samples';
import { Invite } from './invite';
import { Linked } from './linked';
import { OnTable } from './on-table';

@Component({
  imports: [Invite],
  template: `<app-invite mapId="crypt" back="Back" (closed)="closed = true" />`,
})
class InviteHost {
  closed = false;
}

@Component({
  imports: [Linked],
  template: `<app-linked
    mapId="crypt"
    [campaign]="campaign"
    (more)="more = true"
    (closed)="closed = true"
  />`,
})
class LinkedHost {
  readonly campaign = MILL;
  more = false;
  closed = false;
}

@Component({ imports: [OnTable], template: `<app-on-table mapId="mine" />` })
class OnTableHost {}

/** Opens a part of the invitation on what the server says. */
async function open<T>(host: Type<T>, start: Invitation | null) {
  localStorage.setItem('foldborn-language', 'en');
  const api = fakeInvitations(start);
  const cast = [BRANN, SKELETON];
  api.playersView.mockResolvedValue(playersView(sceneOf(CRYPT, cast), cast, 'medieval', null));
  TestBed.configureTestingModule({ providers: [{ provide: Api, useValue: api }] });
  const invitations = TestBed.inject(Invitations);
  invitations.now.set(start);
  const fixture = TestBed.createComponent(host);
  fixture.detectChanges();
  await settle(fixture);
  const root = fixture.nativeElement as HTMLElement;
  /** Clicks something and waits for the server. */
  const click = async (id: string) => {
    byId(root, id).click();
    await settle(fixture);
  };
  /** Tells whether something is on the page. */
  const has = (id: string) => !!root.querySelector(`[data-testid="${id}"]`);
  return { api, fixture, invitations, page: fixture.componentInstance, root, click, has };
}

describe('Invite', () => {
  it('opens the invitation and shows the code in both forms', async () => {
    const { api, root } = await open(InviteHost, null);
    expect(api.invite).toHaveBeenCalledExactlyOnceWith('crypt', false);
    expect(root.querySelector('svg[role="img"] path')!.getAttribute('d')).toContain('h1v1h-1z');
    expect(byId(root, 'address').textContent).toBe('172.20.10.3:4310');
    expect(byId(root, 'code').getAttribute('aria-label')).toBe('Code 4 7 2 9');
    expect(byId(root, 'count').textContent).toBe('No screen yet');
  });

  it('keeps an invitation already open, counts who came, and leaves', async () => {
    const { api, page, root, click } = await open(InviteHost, { ...OPENED, screens: 2 });
    expect(api.invite).not.toHaveBeenCalled();
    expect(byId(root, 'count').textContent).toBe('2 screens follow');
    await click('invite-close');
    expect(page.closed).toBe(true);
  });

  it('offers the other address, and puts it in the QR code', async () => {
    const { root, click } = await open(InviteHost, OPENED);
    const before = root.querySelector('svg path')!.getAttribute('d');
    await click('other-address');
    expect(byId(root, 'address').textContent).toBe('[2a01::20]:4310');
    expect(root.querySelector('svg path')!.getAttribute('d')).not.toBe(before);
    await click('other-address');
    expect(byId(root, 'address').textContent).toBe('172.20.10.3:4310');
  });

  it('says what to do without a Wi-Fi, or when the server does not answer', async () => {
    const { api, fixture, invitations, root, click, has } = await open(InviteHost, {
      ...OPENED,
      addresses: [],
    });
    expect(byId(root, 'no-address').textContent).toContain('make up');
    invitations.now.set(null);
    api.invite.mockRejectedValueOnce(new Error('gone'));
    await invitations.open('crypt');
    await settle(fixture);
    expect(has('invite-failed')).toBe(true);
    await click('invite-retry');
    expect(has('invite-failed')).toBe(false);
  });
});

describe('Linked', () => {
  it('shows what the players see, and warns when a screen is silent', async () => {
    const { root } = await open(LinkedHost, { ...OPENED, screens: 4, lost: 1 });
    expect(byId(root, 'screens').textContent).toContain('4 screens are linked');
    expect(byId(root, 'silent').textContent).toBe('One screen stopped answering.');
    expect(root.querySelector('app-board-view')).not.toBeNull();
  });

  it('hides the map, then shows it again', async () => {
    const { api, root, click } = await open(LinkedHost, OPENED);
    await click('hide');
    expect(api.putOnTable).toHaveBeenLastCalledWith('crypt', true);
    expect(root.querySelector('app-board-view')).toBeNull();
    expect(root.querySelector('.preview img')).not.toBeNull();
    await click('hide');
    expect(api.putOnTable).toHaveBeenLastCalledWith('crypt', false);
  });

  it('invites someone else, or sends everyone away', async () => {
    const { api, page, click } = await open(LinkedHost, OPENED);
    await click('more');
    expect(page.more).toBe(true);
    await click('disconnect');
    expect(api.disconnect).toHaveBeenCalled();
    expect(page.closed).toBe(true);
  });

  it('previews the letter the players see, and takes it off', async () => {
    const { invitations, fixture, root, click, has } = await open(LinkedHost, OPENED);
    await invitations.show(LETTER);
    await settle(fixture);
    expect(byId(root, 'preview').textContent).toContain('Do not go down.');
    expect(has('hide')).toBe(false);
    await click('withdraw');
    expect(has('hide')).toBe(true);
  });

  it('stays open when the players could not be sent away', async () => {
    const { api, page, root, click } = await open(LinkedHost, OPENED);
    api.disconnect.mockRejectedValue(new Error('gone'));
    await click('disconnect');
    expect(page.closed).toBe(false);
    expect(root.querySelector('[role="alert"]')).not.toBeNull();
  });

  it('puts this map on the table when another one is there', async () => {
    const start = { ...OPENED, map: { id: 'mine', name: 'The mine' } };
    const { api, click, has } = await open(LinkedHost, start);
    await click('put');
    expect(api.putOnTable).toHaveBeenCalledWith('crypt', false);
    expect(has('put')).toBe(false);
  });
});

describe('OnTable', () => {
  it('says nothing while nobody is invited', async () => {
    const { root } = await open(OnTableHost, null);
    expect(root.textContent!.trim()).toBe('');
  });

  it('reminds what the players see, until this map is on the table', async () => {
    const { api, root, click } = await open(OnTableHost, OPENED);
    const text = () => byId(root, 'on-table').textContent!.replace(/\s+/g, ' ').trim();
    expect(text()).toBe('The players still see The crypt. This map stays secret.');
    await click('table-put');
    expect(api.putOnTable).toHaveBeenLastCalledWith('mine', false);
    expect(text()).toBe('The players see this map. They see each change as you make it.');
    await click('table-hide');
    expect(text()).toBe('The players see the landscape. This map stays secret.');
  });

  it('says that a letter covers the map, and takes it off', async () => {
    const { invitations, fixture, root, click, has } = await open(OnTableHost, OPENED);
    await invitations.show(LETTER);
    await settle(fixture);
    expect(byId(root, 'shown-now').textContent).toContain('“The letter of the miller”');
    expect(has('table-put')).toBe(false);
    await click('withdraw-now');
    expect(has('on-table')).toBe(true);
  });
});
