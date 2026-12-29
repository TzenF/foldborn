import { Component, ElementRef, signal, viewChild } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { byId } from '../testing/page';
import { cursor } from './cursor';

/** A button that gives way to a form, like those of a fight. */
@Component({
  template: `
    @if (isOpen()) {
      <form data-testid="form"><input #field data-testid="field" /></form>
    } @else {
      <button #opener type="button" data-testid="opener">Add</button>
    }
  `,
})
class Host {
  readonly isOpen = signal(false);
  private readonly field = viewChild<ElementRef<HTMLElement>>('field');
  private readonly opener = viewChild<ElementRef<HTMLElement>>('opener');
  private readonly cursorTo = cursor();

  /** Opens the form, or closes it. */
  open(isOpen: boolean): void {
    this.isOpen.set(isOpen);
    this.cursorTo(() => this.field() ?? this.opener());
  }
}

describe('cursor', () => {
  const scroll = vi.fn();

  beforeEach(() => (HTMLElement.prototype.scrollIntoView = scroll));
  afterEach(() => {
    Reflect.deleteProperty(HTMLElement.prototype, 'scrollIntoView');
    scroll.mockReset();
  });

  it('goes to the field that opens, with its form on screen, then back to the button', () => {
    const fixture = TestBed.createComponent(Host);
    const root = fixture.nativeElement as HTMLElement;
    fixture.detectChanges();
    fixture.componentInstance.open(true);
    fixture.detectChanges();
    expect(document.activeElement).toBe(byId(root, 'field'));
    expect(scroll.mock.contexts).toEqual([byId(root, 'form'), byId(root, 'field')]);
    fixture.componentInstance.open(false);
    fixture.detectChanges();
    expect(document.activeElement).toBe(byId(root, 'opener'));
    expect(scroll).toHaveBeenCalledTimes(2);
  });

  it('does nothing once the page is closed', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    fixture.destroy();
    expect(() => fixture.componentInstance.open(true)).not.toThrow();
  });
});
