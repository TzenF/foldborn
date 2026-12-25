import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FoundPlace } from '../core/found-place';
import { Place } from './place';

@Component({
  imports: [Place],
  template: `<section appPlace="a"><textarea></textarea></section>
    <section appPlace="b"><input /></section>`,
})
class Page {}

describe('Place', () => {
  it('scrolls to the place that was asked for, once, and lights it up', async () => {
    const fixture = TestBed.createComponent(Page);
    const root: HTMLElement = fixture.nativeElement;
    document.body.append(root);
    const [first, second] = [...root.querySelectorAll('section')];
    second!.scrollIntoView = vi.fn();
    fixture.detectChanges();
    const found = TestBed.inject(FoundPlace);
    found.wanted.set('b');
    fixture.detectChanges();
    await new Promise((resolve) => setTimeout(resolve));
    fixture.detectChanges();
    expect(second!.scrollIntoView).toHaveBeenCalledTimes(1);
    expect(second!.classList).toContain('found-place');
    expect(first!.classList).not.toContain('found-place');
    expect(document.activeElement).toBe(second!.querySelector('input'));
    expect(found.wanted()).toBeNull();
    root.remove();
  });
});
