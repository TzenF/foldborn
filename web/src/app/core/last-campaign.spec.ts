import { TestBed } from '@angular/core/testing';
import { LastCampaign } from './last-campaign';

describe('LastCampaign', () => {
  const [mill, abyss, draft] = [
    { id: 'mill', ready: true },
    { id: 'abyss', ready: true },
    { id: 'draft', ready: false },
  ];

  beforeEach(() => localStorage.clear());

  it('goes on with the campaign opened last', () => {
    const last = TestBed.inject(LastCampaign);
    last.keep('abyss');
    expect(last.among([mill, abyss])).toBe(abyss);
  });

  it('takes the one changed last when it does not know, or when that one is gone', () => {
    const last = TestBed.inject(LastCampaign);
    expect(last.among([draft, mill, abyss])).toBe(mill);
    last.keep('gone');
    expect(last.among([mill, abyss])).toBe(mill);
    expect(last.among([draft])).toBeUndefined();
  });
});
