import { TestBed } from '@angular/core/testing';
import { Api } from '../../core/api';
import { Files } from '../../core/files';
import { byId, settle } from '../../testing/page';
import { CRYPT } from '../../testing/samples';
import { OwnPicture } from './own-picture';

describe('OwnPicture', () => {
  const api = { addPicture: vi.fn<Api['addPicture']>() };
  const files = { cut: vi.fn<Files['cut']>() };

  /** Opens a picture of 2700 by 1800 pixels, shown at a tenth of its size. */
  function open(name: string, size = { width: 2700, height: 1800 }) {
    localStorage.setItem('foldborn-language', 'en');
    URL.createObjectURL = () => 'blob:plan';
    URL.revokeObjectURL = () => undefined;
    api.addPicture.mockReset().mockResolvedValue(CRYPT);
    files.cut.mockReset().mockResolvedValue(['a', 'b']);
    TestBed.configureTestingModule({
      providers: [
        { provide: Api, useValue: api },
        { provide: Files, useValue: files },
      ],
    });
    const fixture = TestBed.createComponent(OwnPicture);
    const inputs = { campaignId: 'mill', place: 'castle', file: new File(['x'], name) };
    for (const [input, value] of Object.entries({ ...inputs, picture: size }))
      fixture.componentRef.setInput(input, value);
    const made: string[] = [];
    fixture.componentInstance.made.subscribe((id) => made.push(id));
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    const sheet = byId<SVGSVGElement>(root, 'sheet');
    sheet.setPointerCapture = () => undefined; // these events come from no real pointer
    sheet.getBoundingClientRect = () => new DOMRect(0, 0, size.width / 10, size.height / 10);
    /** Drags a corner to a point of the screen. */
    const drag = (corner: number, clientX: number, clientY: number) => {
      byId(root, `corner-${corner}`).dispatchEvent(new MouseEvent('pointerdown'));
      sheet.dispatchEvent(new MouseEvent('pointermove', { clientX, clientY }));
      sheet.dispatchEvent(new MouseEvent('pointerup'));
      fixture.detectChanges();
    };
    /** Makes the map. */
    const create = async () => {
      root.querySelector('form')!.dispatchEvent(new Event('submit'));
      await settle(fixture);
    };
    return { fixture, root, drag, create, made };
  }

  it('reads the size and the name of the map in the ones of the file', () => {
    const { root } = open('the_crypt-18x12.png');
    expect(byId(root, 'size').textContent).toBe('That is 18 by 12 cells: 90 ft by 60 ft.');
    expect(byId<HTMLInputElement>(root, 'name').value).toBe('The crypt');
    expect(byId(root, 'grid').getAttribute('d')!.match(/M/g)).toHaveLength(17 + 11);
  });

  it('cuts the picture inside the frame, cell by cell, and says which map it made', async () => {
    const { root, fixture, drag, create, made } = open('plan.png');
    drag(0, 30, 30);
    drag(3, 240, 150);
    drag(3, 240, 170);
    byId(root, 'fewer').click();
    fixture.detectChanges();
    expect(byId(root, 'count').textContent).toBe('23');
    await create();
    const part = { x: 300, y: 300, width: 2100, height: 1400 };
    expect(files.cut).toHaveBeenCalledWith({ width: 2700, height: 1800 }, part, 23, 15);
    expect(api.addPicture).toHaveBeenCalledWith('mill', {
      ...{ name: 'Plan', place: 'castle', width: 23, height: 15, pieces: ['a', 'b'] },
    });
    expect(made).toEqual(['crypt']);
  });

  it('keeps the frame on the picture, and its corners apart', () => {
    const { root, drag } = open('plan.png');
    drag(1, 900, -50);
    expect(byId(root, 'corner-1').getAttribute('transform')).toContain('translate(2700 0)');
    drag(1, 0, 0);
    expect(byId(root, 'corner-1').getAttribute('transform')).toContain('translate(270 0)');
  });

  it('moves a corner with the arrow keys', () => {
    const { root, fixture } = open('plan.png');
    const corner = byId(root, 'corner-0');
    corner.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
    corner.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', shiftKey: true }));
    fixture.detectChanges();
    expect(byId(root, 'corner-0').getAttribute('transform')).toContain('translate(5 50)');
  });

  it('refuses a part that no square cell can fill', () => {
    const { root } = open('banner.png', { width: 3000, height: 100 });
    expect(root.querySelector('[role="alert"]')!.textContent).toContain('too long');
    expect(byId<HTMLButtonElement>(root, 'create').disabled).toBe(true);
  });

  it('keeps the grid and says so when the map cannot be made', async () => {
    const { root, create, made } = open('plan.png');
    api.addPicture.mockRejectedValue(new Error('cut'));
    await create();
    expect(root.querySelector('[role="alert"]')).not.toBeNull();
    expect(byId<HTMLButtonElement>(root, 'create').disabled).toBe(false);
    expect(made).toEqual([]);
  });
});
