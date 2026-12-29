import type { Routes } from '@angular/router';
import { lighthouse } from '@demo/lighthouse';
import { pagesOf } from '@demo/pages';
import { routes } from '../app/app.routes';
import { demoRoutes } from './demo.config';

const PAGES = pagesOf(lighthouse('en'));

/** Tells whether an address belongs to a route. */
const suits = (path: string, page: string): boolean =>
  new RegExp(`^${path.replace(/:\w+/gu, '[^/]+')}$`, 'u').test(page);

/** Lists the routes that have an address of their own. */
const pathsOf = (all: Routes): string[] =>
  all.map(({ path }) => path!).filter((path) => path && path !== '**');

describe('The pages of the demo', () => {
  // A route written for one's own choices, which the demo starts without: the 404 page finds its way there.
  const FALLBACK = ['campaigns/:id/choices/:choiceId'];

  it('have a file for every route of the application, so that none answers 404', () => {
    const missing = pathsOf(routes).filter((path) => !PAGES.some((page) => suits(path, page)));
    expect(missing.filter((path) => !FALLBACK.includes(path))).toEqual([]);
  });

  it('all lead somewhere, once', () => {
    const paths = pathsOf(demoRoutes);
    expect(PAGES.filter((page) => !paths.some((path) => suits(path, page)))).toEqual([]);
    expect(new Set(PAGES).size).toBe(PAGES.length);
  });
});
