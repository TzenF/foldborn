import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { lighthouse } from '../src/lighthouse.ts';
import { pagesOf } from '../src/pages.ts';

// Gives each page of the campaign a file of its own: GitHub Pages has no router, and would answer 404.
// Usage: node demo/tools/pages.ts <folder of the built demo>   (see `make build-demo`)

const [folder = ''] = process.argv.slice(2);
const index = readFileSync(join(folder, 'index.html'), 'utf8');
// 404: whatever the visitor creates. The application still finds its way from there.
const pages = ['404', ...pagesOf(lighthouse('en'))];
for (const page of pages) {
  const file = join(folder, `${page}.html`);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, index);
}
console.log(`${pages.length} pages`);
