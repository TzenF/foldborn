import { openHero } from '../../../testing/hero';
import { byId } from '../../../testing/page';
import { BRANN, WREN } from '../../../testing/samples';
import { CopyPage } from './copy';

describe('CopyPage', () => {
  it('shows the PDF beside the essentials, which go into the sheet', async () => {
    const { root, click, write, saved } = await openHero(CopyPage, [WREN, BRANN]);
    expect(byId(root, 'frame').getAttribute('src')).toBe('/api/files/pdf#navpanes=0&view=FitH');
    await write('con', '16');
    await write('max-hp', '40');
    click('save-con');
    click('skill-arcana');
    expect((await saved()).sheet).toMatchObject({
      abilities: { con: 16 },
      maxHp: 40,
      saves: ['dex', 'int', 'con'],
      skills: { arcana: 1 },
    });
    expect(byId(root, 'con').parentElement!.textContent).toContain('+3');
  });

  it('goes on to the next player, then to the campaign', async () => {
    const { root } = await openHero(CopyPage, [WREN, BRANN]);
    expect(byId(root, 'next').getAttribute('href')).toBe('/campaigns/mill/heroes/brann/copy');
  });

  it('asks for the PDF when there is none', async () => {
    const { root } = await openHero(CopyPage, [{ ...WREN, pdfId: null, pdfName: null }]);
    expect(root.querySelector('iframe')).toBeNull();
    expect(byId(root, 'pdf')).not.toBeNull();
    expect(byId(root, 'next').getAttribute('href')).toBe('/campaigns/mill');
  });
});
