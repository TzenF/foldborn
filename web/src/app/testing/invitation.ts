import type { Invitation } from '@rules/invitation';
import type { PlayersView } from '@rules/players-view';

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
  /** Changes the invitation and gives it back. */
  const set = (next: Invitation | null) => (now = next);
  return {
    set,
    invitation: vi.fn(async () => now),
    invite: vi.fn(async (_: string, hidden: boolean) => set({ ...OPENED, ...now, hidden })!),
    putOnTable: vi.fn(async (id: string, hidden: boolean) => {
      const name = id === 'crypt' ? 'The crypt' : 'The mine';
      return set({ ...now!, map: { id, name }, hidden })!;
    }),
    disconnect: vi.fn(async () => set(null)),
    playersView: vi.fn(async (): Promise<PlayersView | null> => null),
  };
}
