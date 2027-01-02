import type { Showing, ToShow } from '@rules/handouts';
import type { Invitation } from '@rules/invitation';
import type { PlayersView } from '@rules/players-view';
import { LETTER } from './samples';

/** An invitation with the crypt on the table and nobody linked yet. */
export const OPENED: Invitation = {
  code: '4729',
  addresses: ['172.20.10.3:4310', '[2a01::20]:4310'],
  map: { id: 'crypt', name: 'The crypt' },
  hidden: false,
  screens: 0,
  lost: 0,
};

/** Pretends to be the part of the server that invites the players. */
export function fakeInvitations(start: Invitation | null = null) {
  let now = start;
  let showing: Showing = { handout: null, shop: null, screens: start?.screens ?? 0 };
  /** Changes what is shown in place of the map. */
  const put = (shown: Partial<Showing>) =>
    (showing = { ...showing, handout: null, shop: null, ...shown });
  /** Changes the invitation and gives it back. */
  const set = (next: Invitation | null) => (now = next);
  return {
    set,
    /** Pretends that some screens are linked. */
    link: (screens: number) => (showing = { ...showing, screens }),
    invitation: vi.fn(async () => ({ invitation: now, showing })),
    show: vi.fn(async (what: ToShow) =>
      put(
        'shopId' in what ? { shop: { id: what.shopId, name: 'The forge' } } : { handout: LETTER },
      ),
    ),
    withdraw: vi.fn(async () => put({})),
    invite: vi.fn(async (_: string, hidden: boolean) => set({ ...OPENED, ...now, hidden })!),
    putOnTable: vi.fn(async (id: string, hidden: boolean) => {
      const name = id === 'crypt' ? 'The crypt' : 'The mine';
      return set({ ...now!, map: { id, name }, hidden })!;
    }),
    disconnect: vi.fn(async () => set(null)),
    playersView: vi.fn(async (): Promise<PlayersView | null> => null),
  };
}
