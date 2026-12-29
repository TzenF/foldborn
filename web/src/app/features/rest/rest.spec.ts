import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import type { Campaign, Creature, RestSave } from '@rules/campaign';
import { sceneOf, startFight } from '@rules/fight';
import type { Sheet } from '@rules/sheet';
import { Api } from '../../core/api';
import { byId, settle, supportDialogs, type } from '../../testing/page';
import { BRANN, CRYPT, MILL, WREN } from '../../testing/samples';
import { CampaignPage } from '../campaign/campaign';
import { RestPage } from './rest';

/** Wren, hurt, with two dice left out of five, and half of the slots used. */
const TIRED: Creature = {
  ...WREN,
  version: 4,
  sheet: {
    ...WREN.sheet,
    hitDiceLeft: 2,
    tempHp: 3,
    slots: [{ max: 4, used: 3 }],
    features: 'Stroke of Luck. Once per short rest, a miss becomes a hit.',
  },
};
const DOWN: Creature = {
  ...BRANN,
  sheet: { ...BRANN.sheet, maxHp: 12, hp: 0, deathFailures: 1 },
};

describe('RestPage', () => {
  const api = { campaign: vi.fn(), rest: vi.fn() };

  /** Opens a rest of the group; the next pages of the same test keep what was done. */
  async function open(rest: string, part: Partial<Campaign> = {}) {
    supportDialogs();
    localStorage.setItem('foldborn-language', 'en');
    api.campaign.mockResolvedValue({ ...MILL, creatures: [TIRED, DOWN], ...part });
    api.rest.mockReset();
    api.rest.mockImplementation(async (_: string, heroes: readonly RestSave[]) => ({
      heroes: heroes.map(({ id, version }) => ({ id, version: version + 1 })),
    }));
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: Api, useValue: api }],
    });
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const fixture = TestBed.createComponent(RestPage);
    fixture.componentRef.setInput('id', 'mill');
    fixture.componentRef.setInput('rest', rest);
    fixture.detectChanges();
    await settle(fixture);
    const root = fixture.nativeElement as HTMLElement;
    return {
      root,
      navigate,
      /** Reads the line of a character, without the spaces of the page. */
      line: (id: string) => byId(root, `line-${id}`).textContent!.replace(/\s+/g, ' ').trim(),
      /** Clicks an element and waits for what follows. */
      click: async (id: string) => {
        byId(root, id).click();
        await settle(fixture);
      },
      /** Types the total of the dice. */
      write: async (id: string, value: string) => {
        type(byId<HTMLInputElement>(root, id), value);
        await settle(fixture);
      },
    };
  }

  /** Opens the session after a rest, in the same application. */
  async function session() {
    const fixture = TestBed.createComponent(CampaignPage);
    fixture.componentRef.setInput('id', 'mill');
    fixture.detectChanges();
    await settle(fixture);
    return { fixture, root: fixture.nativeElement as HTMLElement };
  }

  /** The part of a sheet a rest writes. */
  const restOf = ({ hp, tempHp, deathSuccesses, deathFailures, hitDiceLeft, slots }: Sheet) => ({
    ...{ hp, tempHp, deathSuccesses, deathFailures, hitDiceLeft, slots },
  });

  it('shows what a short rest gives back before writing it', async () => {
    const { root, line, click, write, navigate } = await open('short');
    expect(line('wren')).toContain('24 out of 38');
    expect(line('wren')).toContain('Stroke of Luck');
    await click('more');
    expect(line('wren')).toContain('out of 2');
    expect(byId(root, 'missing').textContent).toContain('Wren');
    expect(byId<HTMLButtonElement>(root, 'go').disabled).toBe(true);
    await write('total-wren', '6');
    expect(line('wren')).toContain('+ 2');
    expect(line('wren')).toContain('32 out of 38, instead of 24');
    expect(api.rest).not.toHaveBeenCalled();
    await click('go');
    const [campaignId, heroes] = api.rest.mock.lastCall!;
    expect(campaignId).toBe('mill');
    expect(heroes).toEqual([
      { id: 'wren', version: 4, ...restOf({ ...TIRED.sheet, hp: 32, hitDiceLeft: 1 }) },
    ]);
    expect(navigate).toHaveBeenCalledWith(['/campaigns', 'mill']);
  });

  it('does not let someone at 0 hit points rest', async () => {
    const { root, line } = await open('short');
    expect(byId<HTMLInputElement>(root, 'rests-brann').disabled).toBe(true);
    expect(line('brann')).toContain('at least 1 hit point first');
  });

  it('gives everything back after a long rest', async () => {
    const { line, click } = await open('long');
    expect(line('wren')).toContain('38 out of 38, instead of 24');
    expect(line('wren')).toContain('5 out of 5, instead of 2');
    expect(line('wren')).toContain('4 out of 4, instead of 1');
    await click('go');
    expect(api.rest.mock.lastCall![1]).toEqual([
      expect.objectContaining({
        hp: 38,
        tempHp: null,
        hitDiceLeft: 5,
        slots: [{ max: 4, used: 0 }],
      }),
    ]);
  });

  it('leaves alone who stays awake', async () => {
    const { root, line, click } = await open('long');
    await click('rests-wren');
    expect(line('wren')).toContain('Does not rest');
    expect(byId<HTMLButtonElement>(root, 'go').disabled).toBe(true);
  });

  it('can be undone from the session, every sheet as it was', async () => {
    const { click } = await open('long');
    await click('go');
    const { fixture, root } = await session();
    expect(byId(root, 'rested').textContent).toContain('Long rest done for Wren.');
    expect(byId(root, 'short-rest')).toBeTruthy(); // the next rest does not wait for this one to be undone
    byId(root, 'undo-rest').click();
    await settle(fixture);
    expect(api.rest.mock.lastCall![1]).toEqual([
      { id: 'wren', version: 5, ...restOf(TIRED.sheet) },
    ]);
    expect(root.querySelector('[data-testid="rested"]')).toBeNull();
    expect(byId(root, 'long-rest')).toBeTruthy();
  });

  it('undoes nothing when a sheet changed since', async () => {
    const { click } = await open('long');
    await click('go');
    const { fixture, root } = await session();
    api.rest.mockRejectedValue(new HttpErrorResponse({ status: 409 }));
    byId(root, 'undo-rest').click();
    await settle(fixture);
    expect(byId(root, 'rest-problem').textContent).toContain('nothing was undone');
    expect(root.querySelector('[data-testid="undo-rest"]')).toBeNull();
  });

  it('writes nothing when a sheet changed meanwhile, and reads it again', async () => {
    const { root, click, navigate } = await open('long');
    api.rest.mockRejectedValue(new HttpErrorResponse({ status: 409 }));
    const read = api.campaign.mock.calls.length;
    await click('go');
    expect(byId(root, 'problem').textContent).toContain('nothing was written');
    expect(api.campaign.mock.calls.length).toBe(read + 1);
    expect(navigate).not.toHaveBeenCalled();
  });

  it('waits for the end of a fight', async () => {
    const creatures = [WREN, ...MILL.creatures];
    const { fight } = startFight(sceneOf(CRYPT, creatures), creatures, { p1: 9, p2: 12 });
    const { root } = await open('long', { creatures, maps: [{ ...CRYPT, fight }] });
    expect(byId(root, 'to-fight').getAttribute('href')).toBe('/campaigns/mill/maps/crypt/fight');
    expect(root.querySelector('[data-testid="go"]')).toBeNull();
  });
});
