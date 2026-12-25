import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { openHero } from '../../../testing/hero';
import { byId, choose } from '../../../testing/page';
import { WREN } from '../../../testing/samples';
import { IconPage } from './icon';

describe('IconPage', () => {
  it('changes the silhouette and the colour without touching the sheet', async () => {
    const { click, saved } = await openHero(IconPage);
    click('figure-robot');
    click('color-teal');
    expect(await saved()).toMatchObject({ figure: 'robot', color: 'teal', sheet: WREN.sheet });
  });

  it('keeps the piece of the picture that was framed', async () => {
    const files = {
      open: vi.fn().mockResolvedValue({ width: 400, height: 300 }),
      addIcon: vi.fn().mockResolvedValue({ id: 'face' }),
    };
    HTMLCanvasElement.prototype.getContext = vi.fn().mockReturnValue(null);
    const { fixture, root, click, saved } = await openHero(IconPage, [WREN], files, {
      from: 'players',
    });
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    await choose(byId(root, 'picture'), new File(['…'], 'mage.png'));
    await fixture.whenStable();
    fixture.detectChanges();
    const zoom = byId<HTMLInputElement>(root, 'zoom');
    zoom.value = '3';
    zoom.dispatchEvent(new Event('input'));
    click('keep');
    await vi.waitFor(() => expect(navigate).toHaveBeenCalled());
    expect(files.addIcon.mock.lastCall![2]).toEqual({ x: 150, y: 100, side: 100 });
    expect(navigate.mock.lastCall![0]).toEqual(['/campaigns', 'mill', 'players']);
    expect(await saved()).toMatchObject({ imageId: 'face', sheet: WREN.sheet });
  });

  it('refuses a file that is not a picture, and keeps the old icon', async () => {
    const files = { open: vi.fn().mockResolvedValue('notPicture') };
    const { api, fixture, root } = await openHero(IconPage, [WREN], files);
    await choose(byId(root, 'picture'), new File(['text'], 'fake.png'));
    await fixture.whenStable();
    fixture.detectChanges();
    expect(root.querySelector('[role="alert"]')!.textContent).toContain('not a picture');
    expect(api.saveCreature).not.toHaveBeenCalled();
  });
});
