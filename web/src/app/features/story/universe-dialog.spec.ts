import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { byId, supportDialogs } from '../../testing/page';
import { MILL } from '../../testing/samples';
import { UniverseDialog } from './universe-dialog';

describe('UniverseDialog', () => {
  /** Opens the universe of a campaign. */
  function open(universe = MILL.universe) {
    supportDialogs();
    localStorage.setItem('foldborn-language', 'en');
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(UniverseDialog);
    fixture.componentRef.setInput('campaign', { ...MILL, universe });
    fixture.detectChanges();
    fixture.componentInstance.open();
    return fixture.nativeElement as HTMLElement;
  }

  it('shows the text over the page, and leads to where it is written', () => {
    const root = open();
    expect(root.querySelector('dialog')!.open).toBe(true);
    expect(byId(root, 'universe-text').textContent).toContain('A dark tale.');
    expect(byId(root, 'edit-universe').getAttribute('href')).toBe('/campaigns/mill/settings');
    byId(root, 'close-universe').click();
    expect(root.querySelector('dialog')!.open).toBe(false);
  });

  it('says so when nothing is written', () => {
    expect(byId(open(''), 'universe-text').textContent).toContain('Say here');
  });
});
