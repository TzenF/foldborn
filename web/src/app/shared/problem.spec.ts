import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { byId } from '../testing/page';
import { Problem } from './problem';

describe('Problem', () => {
  it('offers to try again when the server does not answer', () => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(Problem);
    const retry = vi.fn();
    fixture.componentRef.setInput('kind', 'failed');
    fixture.componentInstance.retry.subscribe(retry);
    fixture.detectChanges();
    byId(fixture.nativeElement, 'retry').click();
    expect(retry).toHaveBeenCalledOnce();
  });

  it('leads back to the campaigns when the page does not exist', () => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(Problem);
    fixture.componentRef.setInput('kind', 'notFound');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('a').getAttribute('href')).toBe('/');
  });
});
