import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { byId, supportDialogs } from '../../testing/page';
import { MILL } from '../../testing/samples';
import { CampaignBar } from './campaign-bar';

describe('CampaignBar', () => {
  /** Shows the menu on one page of the campaign. */
  function open(on: string, inside = false) {
    supportDialogs();
    localStorage.clear();
    localStorage.setItem('foldborn-language', 'en');
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(CampaignBar);
    fixture.componentRef.setInput('campaign', MILL);
    fixture.componentRef.setInput('on', on);
    fixture.componentRef.setInput('inside', inside);
    fixture.detectChanges();
    return { fixture, root: fixture.nativeElement as HTMLElement };
  }

  it('leads to every page of the campaign, always in the same order', () => {
    const { root } = open('session');
    const links = [...root.querySelectorAll('nav a')];
    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      '/campaigns/mill',
      '/campaigns/mill/story',
      '/campaigns/mill/people',
      '/campaigns/mill/maps',
      '/campaigns/mill/loot',
    ]);
    expect(byId(root, 'to-settings').getAttribute('href')).toBe('/campaigns/mill/settings');
    expect(byId(root, 'home').getAttribute('href')).toBe('/');
    expect(byId(root, 'home').textContent).toContain('The Black Mill');
  });

  it('marks the page shown, or the one that holds it', () => {
    const { root } = open('maps');
    expect(byId(root, 'to-maps').getAttribute('aria-current')).toBe('page');
    expect(root.querySelectorAll('[aria-current]')).toHaveLength(1);
    TestBed.resetTestingModule();
    expect(byId(open('story', true).root, 'to-story').getAttribute('aria-current')).toBe('true');
  });

  it('opens the search over the page', () => {
    const { fixture, root } = open('loot');
    byId(root, 'open-search').click();
    fixture.detectChanges();
    expect(root.querySelector('dialog')!.open).toBe(true);
  });

  it('remembers the campaign, to go on with it from the first page', () => {
    open('session');
    TestBed.tick();
    expect(localStorage.getItem('foldborn-campaign')).toBe('mill');
  });
});
