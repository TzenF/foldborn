import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import type { NewMap } from '@rules/campaign';
import { MODELS } from '@rules/models';
import type { World } from '@rules/worlds';
import { Api } from '../../core/api';
import { Files } from '../../core/files';
import { byId, choose, settle, type } from '../../testing/page';
import { CRYPT, MILL } from '../../testing/samples';
import { NewMapPage } from './new-map';

describe('NewMapPage', () => {
  const api = { campaign: vi.fn(), addMap: vi.fn<Api['addMap']>(), saveChapter: vi.fn() };

  /** Opens the page for a campaign of some world. */
  async function open(world: World = 'medieval', maps = MILL.maps, chapter?: string) {
    localStorage.setItem('foldborn-language', 'en');
    api.campaign.mockResolvedValue({ ...MILL, world, maps });
    api.addMap.mockReset().mockResolvedValue(CRYPT);
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: Api, useValue: api }],
    });
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const fixture = TestBed.createComponent(NewMapPage);
    fixture.componentRef.setInput('id', 'mill');
    fixture.componentRef.setInput('chapter', chapter);
    fixture.detectChanges();
    await settle(fixture);
    const root = fixture.nativeElement as HTMLElement;
    /** Clicks an element and lets the page follow. */
    const click = (element: HTMLElement) => {
      element.click();
      fixture.detectChanges();
    };
    /** Types in a field. */
    const fill = (id: string, value: string) => {
      type(byId<HTMLInputElement>(root, id), value);
      fixture.detectChanges();
    };
    /** Takes the map and returns what was sent. */
    const take = async (): Promise<NewMap> => {
      root.querySelector('form')!.dispatchEvent(new Event('submit'));
      await fixture.whenStable();
      return api.addMap.mock.lastCall![1];
    };
    return { fixture, root, click, fill, take, navigate };
  }

  /** Lists the other maps offered. */
  const others = (root: HTMLElement) => [
    ...root.querySelectorAll<HTMLElement>('[data-testid="other"]'),
  ];

  it('links the map to the chapter it is drawn for, and never adds it twice', async () => {
    const { root, take, navigate } = await open('medieval', [], 'miller');
    expect(byId(root, 'back').getAttribute('href')).toBe('/campaigns/mill/chapters/miller');
    api.saveChapter.mockReset().mockRejectedValueOnce(new Error('cut'));
    await take();
    expect(navigate).not.toHaveBeenCalled();
    await take();
    expect(api.addMap).toHaveBeenCalledTimes(1);
    expect(api.saveChapter.mock.lastCall).toMatchObject(['miller', 1, { mapIds: ['crypt'] }]);
    expect(navigate).toHaveBeenCalledWith(['/campaigns', 'mill', 'maps', 'crypt'], {
      queryParams: { chapter: 'miller' },
    });
  });

  it('opens on the place of the campaign, and still offers the fifteen others', async () => {
    const { root } = await open('plain-town-night');
    const places = [...root.querySelectorAll('[data-testid^="place-"]')];
    expect(places).toHaveLength(16);
    expect(places[0]!.textContent).toContain('Village');
    expect(places[0]!.textContent).toContain('Suits your campaign');
    expect(places[0]!.getAttribute('aria-pressed')).toBe('true');
  });

  it('gives a copy of the model, cell by cell, and opens it', async () => {
    const { take, navigate } = await open();
    const { ground, things } = MODELS.throneRoom;
    expect(await take()).toEqual({ name: 'The throne room', place: 'castle', ground, things });
    expect(navigate).toHaveBeenCalledWith(['/campaigns', 'mill', 'maps', 'crypt'], {
      queryParams: {},
    });
  });

  it('gives just the ground of the place, at the size asked', async () => {
    const { root, click, fill, take } = await open();
    click(byId(root, 'place-desert'));
    click(others(root).at(-1)!);
    fill('name', ' The dunes ');
    fill('width', '5');
    fill('height', '4');
    expect(await take()).toEqual({
      name: 'The dunes',
      place: 'desert',
      ground: ['sssss', 'sssss', 'sssss', 'sssss'],
      things: ['.....', '.....', '.....', '.....'],
    });
  });

  it('copies a map of the campaign without its pawns', async () => {
    const { root, click, take } = await open();
    click(byId(root, 'copy'));
    const { place, ground, things } = CRYPT;
    expect(await take()).toEqual({ name: 'The crypt, copy', place, ground, things });
  });

  it('copies a map with its picture, at its size, and with nothing explored yet', async () => {
    const picture = { id: 'plan', left: 1000, top: 2000 };
    const ground = ['iiii', 'iiii', 'iiii', 'iiii'];
    const things = ['1111', '1..1', '1..1', '1111'];
    const fog = { on: true, far: 8, seen: ['oooo', 'oooo', '....', '....'] };
    const { root, click, take } = await open('medieval', [
      { ...CRYPT, ground, things, picture, fog },
    ]);
    click(byId(root, 'copy'));
    expect(root.querySelector('[data-testid="width"]')).toBeNull();
    expect(root.querySelectorAll('[data-testid="preview"] [data-testid="piece"]')).toHaveLength(16);
    expect(await take()).toMatchObject({
      ...{ ground, things, pictureId: 'plan' },
      fog: { on: true, far: 8, seen: ['....', '....', '....', '....'] },
    });
  });

  it('says why a file cannot be a map, and opens the grid on a picture', async () => {
    const { fixture, root } = await open('medieval', MILL.maps);
    const opened = vi.spyOn(TestBed.inject(Files), 'openMap');
    /** Chooses a file for which the browser answers this. */
    const answer = async (result: Awaited<ReturnType<Files['openMap']>>) => {
      opened.mockResolvedValueOnce(result);
      await choose(byId(root, 'own'), new File(['x'], 'plan 24x15.png'));
      await settle(fixture);
    };
    await answer('pdf');
    expect(byId(root, 'refusal').textContent).toContain('A PDF cannot be a map');
    await answer('tooLarge');
    expect(byId(root, 'refusal').textContent).toContain('10 MB');
    URL.createObjectURL = () => 'blob:plan';
    URL.revokeObjectURL = () => undefined;
    await answer({ width: 2400, height: 1500 } as ImageBitmap);
    expect(root.querySelector('[data-testid="refusal"]')).toBeNull();
    expect(root.querySelector('h1')!.textContent).toBe('Line up the grid');
    expect(root.querySelector('app-own-picture')).not.toBeNull();
    expect(root.querySelector('[data-testid="copy"]')).toBeNull();
  });

  it('has nothing to copy in a new campaign', async () => {
    const { root } = await open('sea', []);
    expect(root.querySelector('[data-testid="copy"]')).toBeNull();
  });

  it('keeps the name written when another start is chosen, but not the size', async () => {
    const { root, click, fill, take } = await open();
    fill('name', 'Hall of the queen');
    fill('width', '30');
    click(others(root)[0]!);
    const { ground, things } = MODELS.courtyard;
    expect(await take()).toMatchObject({ name: 'Hall of the queen', ground, things });
  });

  it('keeps the page and says so when the map cannot be created', async () => {
    const { fixture, root, take, navigate } = await open();
    api.addMap.mockRejectedValue(new Error());
    await take();
    fixture.detectChanges();
    expect(root.querySelector('[role="alert"]')).not.toBeNull();
    expect(navigate).not.toHaveBeenCalled();
  });
});
