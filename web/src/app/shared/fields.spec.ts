import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { NumberField, TextField } from './fields';

/** A page with one field of each kind. */
@Component({
  imports: [NumberField, TextField],
  template: `
    <input [limits]="[1, 20]" [appNumber]="level()" (appNumberChange)="level.set($event)" />
    <input
      bonus
      late
      [limits]="[-99, 99]"
      [appNumber]="bonus()"
      (appNumberChange)="bonus.set($event ?? 9)"
    />
    <textarea [appText]="text()" (appTextChange)="text.set($event)"></textarea>
  `,
})
class Host {
  readonly level = signal<number | null>(5);
  readonly bonus = signal(9);
  readonly text = signal('Fog');
}

describe('fields', () => {
  /** Shows the page, with a way to type in a field. */
  async function open() {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const fields = fixture.nativeElement.querySelectorAll('input, textarea');
    /** Types in a field, then leaves it. */
    const type = async (index: number, value: string) => {
      fields[index].value = value;
      fields[index].dispatchEvent(new Event('input'));
      fixture.detectChanges();
      fields[index].dispatchEvent(new Event('change'));
      await fixture.whenStable();
      return fields[index].value as string;
    };
    return { host: fixture.componentInstance, fields, type };
  }

  it('keep a possible number, an empty one, and nothing else', async () => {
    const { host, type } = await open();
    expect(await type(0, '12')).toBe('12');
    expect(host.level()).toBe(12);
    for (const wrong of ['21', 'abc', '1.5', '0']) expect(await type(0, wrong)).toBe('12');
    await type(0, '');
    expect(host.level()).toBeNull();
  });

  it('show the sign of a bonus and wait for the reader to finish', async () => {
    const { host, type } = await open();
    expect(await type(1, '11')).toBe('+11');
    expect(await type(1, '-2')).toBe('−2');
    expect(await type(1, '−3')).toBe('−3');
    expect(await type(1, '')).toBe('+9');
    expect(await type(1, '9')).toBe('+9');
    expect(host.bonus()).toBe(9);
  });

  it('grow again when the page changes its width', async () => {
    let resized = () => {};
    vi.stubGlobal(
      'ResizeObserver',
      class {
        /** Keeps what must be called when the size changes. */
        constructor(callback: () => void) {
          resized = callback;
        }
        observe = () => undefined;
        disconnect = () => undefined;
      },
    );
    const { fields } = await open();
    vi.unstubAllGlobals();
    const field = fields[2] as HTMLTextAreaElement;
    Object.defineProperty(field, 'clientWidth', { value: 300 });
    Object.defineProperty(field, 'scrollHeight', { value: 96 });
    resized();
    expect(field.style.height).toBe('100px');
  });

  it('keep a text as it is typed', async () => {
    const { host, fields, type } = await open();
    expect(fields[2].maxLength).toBe(20_000);
    await type(2, 'Fog, and a mill.');
    expect(host.text()).toBe('Fog, and a mill.');
  });
});
