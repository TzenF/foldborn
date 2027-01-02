import type { Provider, Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { byId, settle, type } from './page';

/** Shows a page or a part of one, with ways to click, to type and to read. */
export async function show<T>(
  part: Type<T>,
  inputs: Record<string, unknown> = {},
  { language = 'en', providers = [] as Provider[] } = {},
) {
  localStorage.setItem('foldborn-language', language);
  TestBed.configureTestingModule({
    providers: [provideRouter([{ path: '**', children: [] }]), ...providers],
  });
  const fixture = TestBed.createComponent(part);
  for (const [name, value] of Object.entries(inputs)) fixture.componentRef.setInput(name, value);
  fixture.detectChanges();
  await settle(fixture);
  const root: HTMLElement = fixture.nativeElement;
  /** Finds all that carries a mark. */
  const all = (id: string) => [...root.querySelectorAll<HTMLElement>(`[data-testid="${id}"]`)];
  /** Writes the words of an element on one line, apart from each other like on the screen. */
  const words = (element: HTMLElement) => {
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    const texts: string[] = [];
    while (walker.nextNode()) texts.push(walker.currentNode.textContent!);
    return texts.join(' ').replace(/\s+/gu, ' ').trim();
  };
  return {
    fixture,
    root,
    words,
    /** Changes what the part receives. */
    give: async (name: string, value: unknown) => {
      fixture.componentRef.setInput(name, value);
      await settle(fixture);
    },
    /** Clicks an element, the first one unless told otherwise, and lets the page follow. */
    click: async (id: string, at = 0) => {
      const element = all(id)[at];
      if (!element) throw new Error(`Nothing on the page is marked ${id}, ${at}`);
      element.click();
      await settle(fixture);
    },
    /** Types in a field. */
    write: async (id: string, value: string, at = 0) => {
      type(all(id)[at] as HTMLInputElement, value);
      await settle(fixture);
    },
    /** Chooses a line of a list by its words. */
    choose: async (id: string, line: string) => {
      const field = byId<HTMLSelectElement>(root, id);
      const at = [...field.options].findIndex(({ text }) => text.trim() === line);
      if (at < 0) throw new Error(`${id} has no line called ${line}`);
      field.selectedIndex = at;
      field.dispatchEvent(new Event('change'));
      await settle(fixture);
    },
    /** Presses Enter in the form of a field. */
    enter: async (id: string) => {
      const form = byId(root, id).closest('form')!;
      form.dispatchEvent(new Event('submit', { cancelable: true }));
      await settle(fixture);
    },
    /** Reads an element; nothing when it is not there. */
    read: (id: string, at = 0) => (all(id)[at] ? words(all(id)[at]!) : undefined),
    /** Reads every element that carries a mark. */
    list: (id: string) => all(id).map(words),
  };
}
