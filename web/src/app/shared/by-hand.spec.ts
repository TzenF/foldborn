import { TestBed } from '@angular/core/testing';
import { byId } from '../testing/page';
import { ByHand } from './by-hand';

describe('ByHand', () => {
  it('says which tool is in hand, and what is asked', () => {
    localStorage.setItem('foldborn-language', 'en');
    const fixture = TestBed.createComponent(ByHand);
    fixture.componentRef.setInput('tool', false);
    const asked: (boolean | string)[] = [];
    fixture.componentInstance.used.subscribe((shown) => asked.push(shown));
    fixture.componentInstance.covered.subscribe(() => asked.push('all'));
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    const pressed = ['uncover', 'cover'].map((id) => byId(root, id).getAttribute('aria-pressed'));
    expect(pressed).toEqual(['false', 'true']);
    for (const id of ['uncover', 'cover', 'cover-all']) byId(root, id).click();
    expect(asked).toEqual([true, false, 'all']);
  });
});
