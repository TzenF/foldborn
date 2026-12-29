import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { Api } from '../../core/api';
import { byId, settle, type } from '../../testing/page';
import { BRANN, MILL } from '../../testing/samples';
import { PlayersPage } from './players';

describe('PlayersPage', () => {
  const api = {
    campaign: vi.fn(),
    saveCampaign: vi.fn(),
    addCreature: vi.fn(),
    saveCreature: vi.fn<Api['saveCreature']>(),
  };

  /** Opens the page of a campaign that is being created. */
  async function open(creatures = MILL.creatures, ready = false) {
    let count = 0;
    api.campaign.mockResolvedValue({ ...MILL, creatures, ready });
    api.saveCampaign.mockReset().mockResolvedValue({ version: 2 });
    api.addCreature.mockReset().mockImplementation(async (_, creature) => ({
      ...creature,
      id: `hero-${++count}`,
      version: 1,
    }));
    api.saveCreature.mockReset().mockImplementation(async (_, version) => ({
      version: version + 1,
    }));
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: Api, useValue: api }],
    });
    const fixture = TestBed.createComponent(PlayersPage);
    fixture.componentRef.setInput('id', 'mill');
    fixture.detectChanges();
    await settle(fixture);
    const root = fixture.nativeElement as HTMLElement;
    /** Finds the name and the player of each column. */
    const columns = () =>
      [...root.querySelectorAll('[data-testid="player"]')].map((column) => [
        ...column.querySelectorAll<HTMLInputElement>('input[type="text"]'),
      ]);
    return { fixture, root, columns };
  }

  it('adds four players in a row, with nothing but their names', async () => {
    const { fixture, root, columns } = await open([]);
    for (const [index, name] of ['Wren', 'Brann', 'Isolde', 'Oda'].entries()) {
      expect(columns()).toHaveLength(index + 1);
      type(columns()[index]![0]!, name);
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.detectChanges();
    }
    type(columns()[0]![1]!, 'Sam');
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    byId(root, 'open').click();
    await vi.waitFor(() => expect(navigate).toHaveBeenCalledWith(['/campaigns', 'mill']));
    expect(api.addCreature.mock.calls.map(([, { name }]) => name).sort()).toEqual(
      ['Wren', 'Brann', 'Isolde', 'Oda'].sort(),
    );
    const saved = api.saveCreature.mock.calls.map(([, , content]) => content);
    expect(saved.find(({ player }) => player === 'Sam')?.name).toBe('Wren');
    expect(new Set(saved.map(({ color }) => color)).size).toBe(4);
    expect(api.saveCampaign.mock.lastCall![2].ready).toBe(true);
  });

  it('goes back to the characters when the campaign was already open', async () => {
    const { root } = await open(MILL.creatures, true);
    expect(byId(root, 'to-people').getAttribute('aria-current')).toBe('true');
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    byId(root, 'open').click();
    await vi.waitFor(() => expect(navigate).toHaveBeenCalledWith(['/campaigns', 'mill', 'people']));
  });

  it('finds the players already added, and a place for the next', async () => {
    const { columns } = await open();
    expect(document.title).toMatch(/ \| The Black Mill$/);
    expect(columns().map(([name, player]) => [name!.value, player!.value])).toEqual([
      [BRANN.name, BRANN.player],
      ['', ''],
    ]);
  });
});
