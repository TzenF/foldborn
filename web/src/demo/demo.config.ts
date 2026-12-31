import { HttpBackend, provideHttpClient } from '@angular/common/http';
import {
  type ApplicationConfig,
  computed,
  inject,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import {
  type Routes,
  provideRouter,
  withComponentInputBinding,
  withInMemoryScrolling,
} from '@angular/router';
import { CAVE_ID } from '@demo/addresses';
import { routes } from '../app/app.routes';
import { findFilesWith } from '../app/core/api';
import { DEMO, type Demo } from '../app/core/demo';
import { Language } from '../app/core/language';
import { DemoNetwork } from './demo-network';
import { DemoStore } from './demo-store';
import { DEMO_TEXTS } from './demo-texts';
import { FirstTurn } from './first-turn';

/** The pages of Foldborn, where the first one makes room for the one of the demo. */
export const demoRoutes: Routes = [
  { path: '', loadComponent: () => import('./demo-home').then((m) => m.DemoHome) },
  ...routes.map((route) => (route.path === '' ? { ...route, path: 'campaigns' } : route)),
];

/** Tells the pages what a browser alone cannot do. */
function demo(): Demo {
  const store = inject(DemoStore);
  const language = inject(Language);
  const texts = computed(() => DEMO_TEXTS[language.code()]);
  return {
    noPhones: computed(() => texts().noPhones),
    noCopies: computed(() => texts().noCopies),
    tips: (mapId) => (mapId === CAVE_ID && !store.tipsHidden() ? FirstTurn : null),
  };
}

/** Listens to the address when it asks for a language, and gives the files their own. */
function prepare(): void {
  const wanted = new URLSearchParams(location.search).get('lang');
  if (wanted === 'en' || wanted === 'fr') inject(Language).code.set(wanted);
  const store = inject(DemoStore);
  findFilesWith(
    (id) => store.addressOf(id),
    (id, piece) => store.addressOf(`${id}/${piece}`),
  );
}

export const demoConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(
      demoRoutes,
      withComponentInputBinding(),
      withInMemoryScrolling({ scrollPositionRestoration: 'enabled' }),
    ),
    provideHttpClient(),
    { provide: HttpBackend, useClass: DemoNetwork },
    { provide: DEMO, useFactory: demo },
    provideAppInitializer(prepare),
  ],
};
