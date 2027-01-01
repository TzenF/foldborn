import type { Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import type { Campaign } from '@rules/campaign';
import { MONSTERS } from '@rules/monster-list';
import { Api } from '../core/api';
import { type Model, readyModels } from '../features/foes/model';
import { NewFoeStore } from '../features/foes/new-foe-store';
import { byId, settle } from './page';

/** Finds a monster of the rules by its English name. */
export const model = (name: string, language: 'en' | 'fr' = 'en'): Model =>
  readyModels(MONSTERS, language).find(({ id }) => id === name)!;

/** Shows a part of the page that adds an enemy to a campaign, for the crypt unless told otherwise. */
export async function openPart<T>(
  part: Type<T>,
  campaign: Campaign,
  inputs: Record<string, unknown>,
  { language = 'en', mapId = 'crypt' as string | null } = {},
) {
  localStorage.setItem('foldborn-language', language);
  const api = { campaign: vi.fn().mockResolvedValue(campaign), addCreature: vi.fn() };
  TestBed.configureTestingModule({
    providers: [provideRouter([]), { provide: Api, useValue: api }, NewFoeStore],
  });
  const store = TestBed.inject(NewFoeStore);
  store.mapId.set(mapId ?? undefined);
  await store.load(campaign.id);
  await vi.waitFor(() => expect(store.ready()).not.toEqual([]));
  const add = vi.spyOn(store, 'add').mockResolvedValue();
  const fixture = TestBed.createComponent(part);
  for (const [name, value] of Object.entries(inputs)) fixture.componentRef.setInput(name, value);
  fixture.detectChanges();
  await settle(fixture);
  const root: HTMLElement = fixture.nativeElement;
  return {
    add,
    fixture,
    root,
    store,
    /** Clicks an element and lets the page follow. */
    click: (id: string) => {
      byId(root, id).click();
      fixture.detectChanges();
    },
    /** Reads an element; nothing when it is not there. */
    read: (id: string) =>
      root.querySelector(`[data-testid="${id}"]`)?.textContent!.replace(/\s+/gu, ' ').trim(),
    /** Chooses a line of a list, or types in a field. */
    set: (id: string, value: string) => {
      const field = byId<HTMLInputElement>(root, id);
      field.value = value;
      for (const event of ['input', 'change']) field.dispatchEvent(new Event(event));
      fixture.detectChanges();
    },
  };
}
