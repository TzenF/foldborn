import { Location } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { Api } from '../../core/api';
import { Files } from '../../core/files';
import { byId, choose, settle, type } from '../../testing/page';
import { MILL } from '../../testing/samples';
import { UniversePage } from './universe';

describe('UniversePage', () => {
  const api = {
    campaign: vi.fn(),
    addCampaign: vi.fn(),
    saveCampaign: vi.fn(),
    throwAway: vi.fn(),
  };
  const files = { addLandscape: vi.fn() };

  /** Opens the page, for a new campaign or for one that exists. */
  async function open(id = '') {
    localStorage.setItem('foldborn-language', 'en');
    api.campaign.mockResolvedValue(MILL);
    api.addCampaign.mockReset().mockResolvedValue({ id: 'new', version: 1 });
    api.saveCampaign
      .mockReset()
      .mockImplementation(async (_, version) => ({ version: version + 1 }));
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: Api, useValue: api },
        { provide: Files, useValue: files },
      ],
    });
    const fixture = TestBed.createComponent(UniversePage);
    if (id) fixture.componentRef.setInput('id', id);
    fixture.detectChanges();
    await settle(fixture);
    const root = fixture.nativeElement as HTMLElement;
    /** Waits until everything is saved. */
    const save = async () => {
      await fixture.componentInstance.canLeave();
      fixture.detectChanges();
    };
    return { fixture, root, save };
  }

  it('creates the campaign once, with any universe, then goes on to the players', async () => {
    const { fixture, root, save } = await open();
    expect(byId<HTMLButtonElement>(root, 'next').disabled).toBe(true);
    type(byId(root, 'name'), 'The Copper Abyss');
    type(byId(root, 'universe'), 'Underwater steampunk');
    byId(root, 'world-sea').click();
    await save();
    expect(api.addCampaign).toHaveBeenCalledOnce();
    expect(api.addCampaign.mock.lastCall![0]).toMatchObject({
      name: 'The Copper Abyss',
      universe: 'Underwater steampunk',
      world: 'sea',
      ready: false,
    });
    expect(root.getAttribute('data-world')).toBe('sea');
    expect(TestBed.inject(Location).path()).toBe('/campaigns/new/universe');
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    byId(root, 'next').click();
    await fixture.whenStable();
    expect(navigate).toHaveBeenCalledWith(['/campaigns', 'new', 'players']);
  });

  it('takes a picture and the colours that suit it, and keeps it when a landscape is preferred', async () => {
    files.addLandscape.mockResolvedValue({ imageId: 'mine', color: [150, 30, 10] });
    const { root, save } = await open('mill');
    await choose(byId(root, 'picture'), new File(['…'], 'mine.png'));
    await vi.waitFor(() => expect(root.getAttribute('data-world')).toBe('medieval'));
    await save();
    expect(api.saveCampaign.mock.lastCall![2]).toMatchObject({
      imageId: 'mine',
      useImage: true,
      world: 'volcano',
    });
    byId(root, 'world-ice').click();
    await save();
    expect(byId(root, 'own').getAttribute('aria-pressed')).toBe('false');
    expect(api.saveCampaign.mock.lastCall![2]).toMatchObject({ imageId: 'mine', useImage: false });
  });

  it('takes a composed mood, and lists it with the others afterwards', async () => {
    const { fixture, root, save } = await open('mill');
    byId(root, 'more-moods').click();
    fixture.detectChanges();
    byId(root, 'ready-desert-palace-dusk').click();
    fixture.detectChanges();
    byId(root, 'take').click();
    await save();
    const world = 'desert-palace-dusk';
    expect(api.saveCampaign.mock.lastCall![2]).toMatchObject({ world, useImage: false });
    expect(byId(root, `world-${world}`).getAttribute('aria-pressed')).toBe('true');
    expect(byId(root, `world-${world}`).textContent).toContain('Palace of sand');
  });

  it('says why a picture is refused and keeps the mood', async () => {
    files.addLandscape.mockResolvedValue('notPicture');
    const { fixture, root } = await open('mill');
    await choose(byId(root, 'picture'), new File(['text'], 'fake.png'));
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(root.querySelector('[role="alert"]')!.textContent).toContain('not a picture');
    });
    expect(byId(root, 'world-medieval').getAttribute('aria-pressed')).toBe('true');
  });

  it('puts the campaign in the trash after asking', async () => {
    const { root } = await open('mill');
    vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const ask = vi.spyOn(window, 'confirm').mockReturnValue(false);
    byId(root, 'delete').click();
    expect(api.throwAway).not.toHaveBeenCalled();
    ask.mockReturnValue(true);
    byId(root, 'delete').click();
    await vi.waitFor(() => expect(api.throwAway).toHaveBeenCalledWith('campaigns', 'mill'));
  });

  it('becomes the settings once the campaign is open, with the language and no way to create', async () => {
    const { fixture, root } = await open('mill');
    expect(root.querySelector('h1')!.textContent).toBe('Settings');
    expect(byId(root, 'to-settings').getAttribute('aria-current')).toBe('page');
    expect(root.querySelector('[data-testid="next"]')).toBeNull();
    type(byId(root, 'name'), 'The White Mill');
    fixture.detectChanges();
    expect(byId(root, 'home').textContent).toContain('The White Mill');
    expect(document.title).toBe('Settings | The White Mill');
    byId(root, 'language').click();
    fixture.detectChanges();
    expect(root.querySelector('h1')!.textContent).toBe('Réglages');
  });

  it('has no menu while the campaign is being created', async () => {
    const { root } = await open();
    expect(root.querySelector('app-campaign-bar')).toBeNull();
    expect(document.title).toBe('New campaign | Foldborn');
  });
});
