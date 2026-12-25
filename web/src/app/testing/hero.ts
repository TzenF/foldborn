import type { Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import type { Creature } from '@rules/campaign';
import { Api } from '../core/api';
import { Files } from '../core/files';
import { byId, settle, type } from './page';
import { MILL, WREN } from './samples';
import type { HeroPage } from '../features/hero/hero-page';

/** Opens a page about Wren, with ways to click, type and read what was saved. */
export async function openHero<T extends HeroPage>(
  page: Type<T>,
  creatures: readonly Creature[] = [WREN],
  files: object = {},
  inputs: Record<string, string> = {},
) {
  localStorage.setItem('foldborn-language', 'en');
  const api = {
    addCreature: vi.fn(),
    campaign: vi.fn().mockResolvedValue({ ...MILL, creatures }),
    saveCreature: vi.fn<Api['saveCreature']>(async (_, version) => ({ version: version + 1 })),
    throwAway: vi.fn(),
  };
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      { provide: Api, useValue: api },
      { provide: Files, useValue: files },
    ],
  });
  const fixture = TestBed.createComponent(page);
  const all: Record<string, string> = { id: 'mill', heroId: 'wren', ...inputs };
  for (const [name, value] of Object.entries(all)) fixture.componentRef.setInput(name, value);
  fixture.detectChanges();
  await settle(fixture);
  const root: HTMLElement = fixture.nativeElement;
  return {
    api,
    fixture,
    root,
    /** Clicks an element and lets the page follow. */
    click: (id: string) => {
      byId(root, id).click();
      fixture.detectChanges();
    },
    /** Types in a field and lets the page follow. */
    write: async (id: string, value: string) => {
      type(byId<HTMLInputElement>(root, id), value);
      fixture.detectChanges();
      await Promise.resolve();
      fixture.detectChanges();
    },
    /** Reads the value of a field. */
    read: (id: string) => byId<HTMLInputElement>(root, id).value,
    /** Returns what the database last received. */
    saved: async (): Promise<Creature> => {
      expect(await fixture.componentInstance.canLeave()).toBe(true);
      return api.saveCreature.mock.lastCall?.[2] as Creature;
    },
  };
}
