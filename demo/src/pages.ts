import { CHOICE_KINDS, CHOICE_PARTS } from '../../rules/src/choices.ts';
import { CAMPAIGN_ID } from './addresses.ts';
import type { Data } from './data.ts';

const REST = ['short', 'long'];

/**
 * Lists the address of every page of the demo: GitHub Pages has no router, so each one needs a file of its own, or it
 * answers 404. A test compares this list with the routes of the application.
 */
export function pagesOf({ maps, chapters, creatures, shops }: Data): string[] {
  const campaign = `campaigns/${CAMPAIGN_ID}`;
  const inCampaign = [
    'people',
    'foes/new',
    'maps',
    'maps/new',
    'story',
    'loot',
    'loot/items',
    'shops/new',
    'settings',
    'universe',
    'players',
    'choices',
    ...[...CHOICE_KINDS, 'spell'].map((kind) => `choices/new/${kind}`),
    ...REST.map((rest) => `rest/${rest}`),
    ...chapters.flatMap(({ id }) => [`chapters/${id}`, `chapters/${id}/last-time`]),
    ...creatures.flatMap(({ id, side }) =>
      side === 'hero'
        ? [
            `heroes/${id}`,
            ...['copy', 'spells', 'icon'].map((page) => `heroes/${id}/${page}`),
            ...CHOICE_PARTS.map((part) => `heroes/${id}/choices/${part}`),
          ]
        : ['', '/spells', '/choices/spells', '/icon'].map((page) => `foes/${id}${page}`),
    ),
    ...maps.flatMap(({ id }) => [`maps/${id}`, `maps/${id}/fight`]),
    ...shops.flatMap(({ id }) => [`shops/${id}`, `shops/${id}/change`]),
  ];
  return [
    'campaigns',
    'new',
    'trash',
    campaign,
    ...inCampaign.map((page) => `${campaign}/${page}`),
    ...maps.map(({ id }) => `table/${id}`),
  ];
}
