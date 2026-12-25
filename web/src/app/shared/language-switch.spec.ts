import { TestBed } from '@angular/core/testing';
import { byId } from '../testing/page';
import { LanguageSwitch } from './language-switch';

describe('LanguageSwitch', () => {
  it('offers the other language', () => {
    localStorage.setItem('foldborn-language', 'en');
    const fixture = TestBed.createComponent(LanguageSwitch);
    fixture.detectChanges();
    const button = byId(fixture.nativeElement, 'language');
    expect(button.textContent.trim()).toBe('Français');
    button.click();
    fixture.detectChanges();
    expect(button.textContent.trim()).toBe('English');
    localStorage.clear();
  });
});
