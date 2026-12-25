import { TestBed } from '@angular/core/testing';
import { Language } from './language';
import { EN, FR } from './texts';

describe('Language', () => {
  beforeEach(() => localStorage.clear());

  it('follows the browser, else speaks English', () => {
    vi.spyOn(navigator, 'language', 'get').mockReturnValue('fr-FR');
    expect(TestBed.inject(Language).texts()).toBe(FR);
    TestBed.resetTestingModule();
    vi.spyOn(navigator, 'language', 'get').mockReturnValue('de-DE');
    expect(TestBed.inject(Language).texts()).toBe(EN);
  });

  it('remembers the language chosen', () => {
    vi.spyOn(navigator, 'language', 'get').mockReturnValue('en-US');
    TestBed.inject(Language).toggle();
    TestBed.resetTestingModule();
    expect(TestBed.inject(Language).code()).toBe('fr');
  });

  it('writes plurals in both languages', () => {
    expect([0, 1, 2].map(EN.mapCount)).toEqual(['no map yet', '1 map', '2 maps']);
    expect([0, 1, 2].map(FR.mapCount)).toEqual(['pas encore de carte', '1 carte', '2 cartes']);
  });
});
