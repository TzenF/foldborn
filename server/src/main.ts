import { connect, migrate } from './adapters/database.ts';
import { emptyOld } from './adapters/trash.ts';
import { buildApp } from './app.ts';
import { GATE, Gate } from './gate.ts';

const url = process.env['DATABASE_URL'];
if (!url) throw new Error('DATABASE_URL is missing');

const pool = connect(url);
for (const file of await migrate(pool)) console.log(`Migration applied: ${file}`);
await emptyOld(pool);

const gate = new Gate(pool, GATE);
const app = buildApp(pool, gate);
await app.listen({ host: '0.0.0.0', port: 3000 });
await gate.resume();
console.log('Foldborn server ready');

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, async () => {
    await gate.stop();
    await app.close(); // lets a save in progress finish
    await pool.end();
    process.exit(0);
  });
}
