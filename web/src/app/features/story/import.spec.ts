import { TestBed } from '@angular/core/testing';
import { Api } from '../../core/api';
import { byId, choose, supportDialogs } from '../../testing/page';
import { STYLES, body, paragraph, word } from '../../testing/word';
import { ImportDialog } from './import';

describe('ImportDialog', () => {
  const api = { addChapters: vi.fn() };

  /** Opens the form and chooses a file. */
  async function open(file: File) {
    supportDialogs();
    localStorage.setItem('foldborn-language', 'en');
    vi.resetAllMocks();
    TestBed.configureTestingModule({ providers: [{ provide: Api, useValue: api }] });
    const fixture = TestBed.createComponent(ImportDialog);
    fixture.componentRef.setInput('campaignId', 'mill');
    fixture.detectChanges();
    fixture.componentInstance.open();
    const root = fixture.nativeElement as HTMLElement;
    await choose(byId(root, 'document'), file);
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(root.querySelector('[data-testid="found"], [role="alert"]')).not.toBeNull();
    });
    return { fixture, root };
  }

  it('shows the chapters and what is left out, then adds them once', async () => {
    const content =
      paragraph('Les pompes', 'Titre1') +
      '<w:p><w:r><w:drawing/></w:r></w:p>' +
      paragraph('L’épave', 'Titre1');
    const file = await word({ 'word/document.xml': body(content), 'word/styles.xml': STYLES });
    const { fixture, root } = await open(file);
    expect(byId(root, 'found').textContent).toContain('L’épave');
    expect(byId(root, 'lost').textContent).toContain('1 picture');
    expect(api.addChapters).not.toHaveBeenCalled();
    const added = vi.fn();
    fixture.componentInstance.added.subscribe(added);
    byId(root, 'keep').click();
    await fixture.whenStable();
    expect(api.addChapters.mock.lastCall![1]).toMatchObject([
      { name: 'Les pompes' },
      { name: 'L’épave' },
    ]);
    expect(added).toHaveBeenCalledTimes(1);
  });

  it('says why a file cannot be imported', async () => {
    const { root } = await open(new File(['…'], 'story.pdf'));
    expect(root.querySelector('[role="alert"]')!.textContent).toContain('Only Word');
    expect(root.querySelector('[data-testid="keep"]')).toBeNull();
  });
});
