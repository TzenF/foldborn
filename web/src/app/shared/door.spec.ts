import { TestBed } from '@angular/core/testing';
import { DRAWN } from '@rules/worlds';
import { Door } from './door';

describe('Door', () => {
  /** Draws the door of a campaign. */
  function open(campaign: object): SVGElement {
    const fixture = TestBed.createComponent(Door);
    fixture.componentRef.setInput('campaign', campaign);
    fixture.detectChanges();
    return fixture.nativeElement.querySelector('svg');
  }

  it.each(DRAWN)('opens on the landscape of %s', (world) => {
    const door = open({ world, imageId: null, useImage: false });
    expect(door.querySelector('image')!.getAttribute('href')).toBe(`/worlds/${world}.svg`);
    expect(door.querySelector('clipPath path')!.getAttribute('d')).toMatch(/^M.*Z$/);
  });

  it('opens on the picture of the game master', () => {
    const door = open({ world: 'sea', imageId: 'lava', useImage: true });
    expect(door.querySelector('image')!.getAttribute('href')).toBe('/api/files/lava');
  });

  it('cuts each door with its own shape when several are on the page', () => {
    const doors = [1, 2].map(() => open({ world: 'sea', imageId: null, useImage: false }));
    const [first, second] = doors.map((door) => door.querySelector('clipPath')!.id);
    expect(first).not.toBe(second);
  });
});
