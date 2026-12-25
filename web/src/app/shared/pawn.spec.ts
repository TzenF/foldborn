import { TestBed } from '@angular/core/testing';
import { BRANN, SKELETON } from '../testing/samples';
import { CreatureToken } from './creature-token';
import type { Look } from './pawn';

describe('PawnToken and CreatureToken', () => {
  /** Draws a creature. */
  function draw(look: Look) {
    const fixture = TestBed.createComponent(CreatureToken);
    fixture.componentRef.setInput('look', look);
    fixture.detectChanges();
    const root: HTMLElement = fixture.nativeElement;
    const circle = root.querySelector('circle')!;
    return { root, ring: circle.getAttribute('stroke'), ground: circle.getAttribute('fill') };
  }

  it('circle the players in gold and the enemies in red, on the colour chosen', () => {
    expect(draw(SKELETON).ring).toBe('#d23b2a');
    expect(draw(BRANN)).toMatchObject({ ring: '#ffc24a', ground: '#8e3b1e' });
    expect(draw({ ...BRANN, color: 'teal' }).ground).toBe('#14707a');
    expect(draw(BRANN).root.querySelector('use')!.getAttribute('href')).toBe(
      '/figures.svg#warrior',
    );
  });

  it('show the picture of the reader instead of the silhouette', () => {
    const { root } = draw({ ...BRANN, imageId: 'face' });
    expect(root.querySelector('image')!.getAttribute('href')).toBe('/api/files/face');
    expect(root.querySelector('use')).toBeNull();
  });
});
