import { createInterface } from 'node:readline/promises';
import { type Copy, listCopies, makeBackup } from './adapters/backups.ts';
import { connect } from './adapters/database.ts';
import { type CampaignLine, CopyRefused, Restoration, campaignsOf } from './adapters/restore.ts';
import { EN, FR } from './restore-texts.ts';

// `make restore`: a conversation in the terminal, that works even when the interface does not open.

const url = process.env['DATABASE_URL'];
if (!url) throw new Error('DATABASE_URL is missing');

const t = process.env['LANG']?.startsWith('fr') ? FR : EN;
const terminal = createInterface({ input: process.stdin, output: process.stdout });
const closing = new AbortController();
terminal.once('close', () => closing.abort());

/** Asks something; an answer that can no longer come is an empty one. */
async function ask(question: string): Promise<string> {
  const { signal } = closing;
  if (signal.aborted) return '';
  const answer = await terminal.question(question, { signal }).catch((error: unknown) => {
    if (signal.aborted) return '';
    throw error;
  });
  return answer.trim();
}

/** Asks to go on, which takes a whole word: a key pressed by mistake must not replace anything. */
async function isSure(question: string): Promise<boolean> {
  return [t.yes, EN.yes].includes((await ask(question)).toLowerCase());
}

/** Shows the copies, the latest at the bottom, just above the question. */
function show(copies: readonly Copy[]): void {
  console.log(`\n${t.copies}\n`);
  for (const [at, { name, at: date }] of [...copies.entries()].reverse())
    console.log(`${`${at + 1}`.padStart(4)}  ${t.date(date!).padEnd(32)} ${t.occasion(name)}`);
}

/** Asks for one of the copies until the answer is one of them; nothing when the answer is empty. */
async function choose(copies: readonly Copy[]): Promise<Copy | undefined> {
  for (;;) {
    const answer = await ask(`\n${t.which}`);
    if (!answer) return undefined;
    const copy = /^\d+$/.test(answer) ? copies[Number(answer) - 1] : undefined;
    if (copy) return copy;
    console.log(t.notInList(copies.length));
  }
}

/** Shows campaigns, one per line. */
function tell(title: string, campaigns: readonly CampaignLine[]): void {
  console.log(`\n${title}`);
  for (const campaign of campaigns) console.log(`  - ${campaign.name} (${t.holds(campaign)})`);
}

/** Leads from the list of the copies to the one to bring back; tells what to do with what it replaces, if anything. */
async function prepare(
  restoration: Restoration,
  address: string,
): Promise<'erase' | 'keep' | undefined> {
  const current = connect(address);
  try {
    const copies = await listCopies(current);
    const readable = copies.filter(({ at }) => at);
    const unreadable = copies.filter(({ at }) => !at);
    if (unreadable.length) console.log(t.unreadable(unreadable.map(({ name }) => name)));
    if (!readable.length) {
      console.log(t.none);
      return undefined;
    }
    show(readable);
    const copy = await choose(readable);
    if (!copy) return undefined;

    console.log(`\n${t.opening}`);
    const coming = await restoration.open(copy.name);
    const lost = (await campaignsOf(current).catch(() => [])).filter(
      ({ id }) => !coming.some((campaign) => campaign.id === id),
    );
    if (coming.length) tell(t.contains(t.date(copy.at!)), coming);
    else console.log(`\n${t.empty}`);
    if (lost.length) tell(t.lost, lost);
    console.log(`\n${t.warning(t.date(copy.at!))}`);
    if (!(await isSure(`\n${t.sure}`))) return undefined;

    const before = await makeBackup(current, 'before').catch(() => undefined);
    if (before) console.log(`\n${t.saved(before.name)}`);
    else if (!(await isSure(`\n${t.notSaved}`))) return undefined;
    return before ? 'erase' : 'keep';
  } finally {
    await current.end();
  }
}

const restoration = new Restoration(url);
try {
  const before = await prepare(restoration, url);
  if (before) await restoration.replace(before);
  console.log(`\n${before ? t.done : t.nothing}`);
} catch (error) {
  if (!(error instanceof CopyRefused)) console.error(error);
  console.log(`\n${error instanceof CopyRefused ? t.refused[error.refusal] : t.failed}`);
  console.log(t.nothing);
  process.exitCode = 1;
} finally {
  await restoration.end();
  terminal.close();
}
