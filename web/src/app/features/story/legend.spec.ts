import { TestBed } from '@angular/core/testing';
import { Legend } from './legend';

describe('Legend', () => {
  it('explains the path, the decisions and the chapters', () => {
    localStorage.setItem('foldborn-language', 'en');
    const fixture = TestBed.createComponent(Legend);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    expect([...root.querySelectorAll('span')].map((line) => line.textContent!.trim())).toEqual([
      'The path taken',
      'A decision of the players',
      'A chapter, so a session',
    ]);
  });
});
