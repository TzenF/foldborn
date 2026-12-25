import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { byId } from '../../testing/page';
import { BELOW } from '../../testing/samples';
import { Loose } from './loose';

describe('Loose', () => {
  it('leads to a chapter that no branch reaches', () => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(Loose);
    fixture.componentRef.setInput('campaignId', 'mill');
    fixture.componentRef.setInput('chapters', [BELOW]);
    fixture.detectChanges();
    const link = byId(fixture.nativeElement, 'loose');
    expect(link.textContent).toContain('Below the mill');
    expect(link.getAttribute('href')).toBe('/campaigns/mill/chapters/below');
  });
});
