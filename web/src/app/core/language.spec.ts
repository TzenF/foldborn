import { TestBed } from '@angular/core/testing';
import { Language, daysOf, sessionDay } from './language';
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

  it('keeps a session that goes on after midnight on its day, until five', () => {
    expect(sessionDay(new Date(2026, 11, 19, 0, 40))).toBe('2026-12-18');
    expect(sessionDay(new Date(2026, 11, 19, 4, 59))).toBe('2026-12-18');
    expect(sessionDay(new Date(2026, 11, 19, 5, 0))).toBe('2026-12-19');
    expect(sessionDay(new Date(2027, 0, 1, 1, 0))).toBe('2026-12-31');
  });

  it('knows a day in both languages', () => {
    expect(daysOf('2026-12-18')).toEqual(['December 18, 2026', '18 décembre 2026']);
  });

  it('writes plurals in both languages', () => {
    expect([0, 1, 2].map(EN.mapCount)).toEqual(['no map yet', '1 map', '2 maps']);
    expect([0, 1, 2].map(FR.mapCount)).toEqual(['pas encore de carte', '1 carte', '2 cartes']);
  });
});
