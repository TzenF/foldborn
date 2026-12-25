import { TestBed } from '@angular/core/testing';
import { Api } from '../core/api';
import { byId, choose } from '../testing/page';
import { PdfButton } from './pdf-button';

describe('PdfButton', () => {
  const api = { addFile: vi.fn().mockResolvedValue({ id: 'pdf' }) };

  /** Chooses a file with some content. */
  async function attach(content: string) {
    localStorage.setItem('foldborn-language', 'en');
    TestBed.configureTestingModule({ providers: [{ provide: Api, useValue: api }] });
    const fixture = TestBed.createComponent(PdfButton);
    fixture.componentRef.setInput('campaignId', 'mill');
    fixture.detectChanges();
    const attached = vi.fn();
    fixture.componentInstance.attached.subscribe(attached);
    await choose(byId(fixture.nativeElement, 'pdf'), new File([content], 'wren.pdf'));
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelector('.busy')).toBeNull();
    });
    return { attached, root: fixture.nativeElement as HTMLElement };
  }

  it('keeps a PDF with the campaign', async () => {
    const { attached } = await attach('%PDF-1.7');
    expect(attached).toHaveBeenCalledWith({ pdfId: 'pdf', pdfName: 'wren.pdf' });
  });

  it('refuses anything else, whatever its name, and says why', async () => {
    const { attached, root } = await attach('Just some text');
    expect(root.querySelector('[role="alert"]')!.textContent).toContain('not a PDF');
    expect(attached).not.toHaveBeenCalled();
  });
});
