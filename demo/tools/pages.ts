import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { CAMPAIGN_ID, CAVE_ID } from '../src/addresses.ts';
import { lighthouse } from '../src/lighthouse.ts';

// Gives each page of the campaign a file of its own: GitHub Pages has no router, and would answer 404.
// Usage: node demo/tools/pages.ts <folder of the built demo>   (see `make build-demo`)

const [folder = ''] = process.argv.slice(2);
const index = readFileSync(join(folder, 'index.html'), 'utf8');
const { maps, chapters, creatures } = lighthouse('en');
const campaign = `campaigns/${CAMPAIGN_ID}`;
const pages = [
  '404', // whatever the visitor creates: the application still finds its way from there
  'campaigns',
  'new',
  'trash',
  campaign,
  ...[
    'people',
    'maps',
    'story',
    'loot',
    'settings',
    'choices',
    'maps/new',
    'rest/short',
    'rest/long',
  ].map((page) => `${campaign}/${page}`),
  ...chapters.map(({ id }) => `${campaign}/chapters/${id}`),
  ...creatures.map(({ id, side }) => `${campaign}/${side === 'hero' ? 'heroes' : 'foes'}/${id}`),
  ...maps.flatMap(({ id }) => [`${campaign}/maps/${id}`, `table/${id}`]),
  `${campaign}/maps/${CAVE_ID}/fight`,
];
for (const page of pages) {
  const file = join(folder, `${page}.html`);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, index);
}
console.log(`${pages.length} pages`);
