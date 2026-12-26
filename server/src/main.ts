import { copyOfTheDay } from './adapters/backups.ts';
import { connect, migrate } from './adapters/database.ts';
import { emptyOld } from './adapters/trash.ts';
import { buildApp } from './app.ts';
import { GATE, Gate } from './gate.ts';

const url = process.env['DATABASE_URL'];
if (!url) throw new Error('DATABASE_URL is missing');

/** How often a new day is looked for, when Foldborn stays open. */
const HOUR = 3_600_000;

const pool = connect(url);

/** Makes the copy of the day. Without it, Foldborn still works: a failure is only written down. */
async function copy(): Promise<void> {
  await copyOfTheDay(pool).then(
    (made) => made && console.log(`Copy of the day: ${made.name}`),
    (error: unknown) => console.error('The copy of the day failed:', error),
  );
}

await copy(); // before the migrations: what they change can be found again
for (const file of await migrate(pool)) console.log(`Migration applied: ${file}`);
await emptyOld(pool);

const gate = new Gate(pool, GATE);
const app = buildApp(pool, gate);
await app.listen({ host: '0.0.0.0', port: 3000 });
await gate.resume();
setInterval(copy, HOUR).unref();
console.log('Foldborn server ready');

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, async () => {
    await gate.stop();
    await app.close(); // lets a save in progress finish
    await pool.end();
    process.exit(0);
  });
}
