import { type Line, MAX_IMPORT_BYTES, linesOf } from '@rules/story';

export type DocumentProblem = 'oldWord' | 'unknown' | 'broken' | 'empty' | 'tooLarge' | 'tooMany';
/** What a document may hold that chapters cannot. */
export type Lost = 'pictures' | 'tables' | 'notes' | 'comments' | 'style';
export interface Read {
  readonly lines: readonly Line[];
  readonly lost: readonly { readonly what: Lost; readonly count: number }[];
}

const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
/** Stops a small file that would unfold into gigabytes. */
const MAX_UNZIPPED = 100_000_000;

/** Reads a Word document or a text file, or says why it cannot. Nothing leaves the browser. */
export async function readDocument(file: File): Promise<Read | DocumentProblem> {
  if (file.size > MAX_IMPORT_BYTES) return 'tooLarge';
  const kind = /\.([a-z]+)$/i.exec(file.name)?.[1]?.toLowerCase();
  if (kind === 'doc' || kind === 'rtf') return 'oldWord';
  if (kind !== 'docx' && kind !== 'txt' && kind !== 'md') return 'unknown';
  const bytes = new Uint8Array(await file.arrayBuffer());
  let read: Read;
  try {
    read = kind === 'docx' ? await readWord(bytes) : { lines: linesOf(decode(bytes)), lost: [] };
  } catch {
    return 'broken';
  }
  return read.lines.some(({ text }) => text.trim()) ? read : 'empty';
}

/** Reads the letters of a text file, whatever wrote it: old Windows programs do not use UTF-8. */
function decode(bytes: Uint8Array<ArrayBuffer>): string {
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder('utf-16le').decode(bytes);
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder('utf-16be').decode(bytes);
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder('windows-1252').decode(bytes);
  }
}

/** Reads the paragraphs of a Word document, and counts what is left behind. */
async function readWord(bytes: Uint8Array<ArrayBuffer>): Promise<Read> {
  const files = listFiles(bytes);
  const main = await xmlOf(files, 'word/document.xml');
  if (!main) throw new Error('Not a Word document');
  const styles = await xmlOf(files, 'word/styles.xml');
  const levels = headingLevels(styles);
  const paragraphs = tags(main, 'p').filter((paragraph) => !isInsideFallback(paragraph));
  const styledLines = paragraphs.map((paragraph) => {
    const style = first(paragraph, 'pStyle')?.getAttributeNS(W, 'val') ?? '';
    const own = first(paragraph, 'outlineLvl')?.getAttributeNS(W, 'val');
    const level = levels.get(style) ?? (own && Number(own) < 9 ? Number(own) + 1 : null);
    const text = textOf(paragraph);
    const listed = level === null && first(paragraph, 'numPr') && text.trim();
    return { level, text: listed ? `• ${text}` : text };
  });
  const lines = styledLines.some(({ level }) => level !== null)
    ? styledLines
    : guessTitles(styledLines, paragraphs, styles);
  /** Counts the elements with a name. */
  const count = (name: string) => tags(main, name).length;
  const pictures = tags(main, 'drawing').length + tags(main, 'pict').length;
  const styled = ['b', 'i', 'color', 'highlight'].some((name) =>
    tags(main, name).some((tag) => tag.parentElement?.parentElement?.localName === 'r'),
  );
  const lost = [
    { what: 'pictures', count: pictures },
    { what: 'tables', count: count('tbl') },
    { what: 'notes', count: count('footnoteReference') + count('endnoteReference') },
    { what: 'comments', count: count('commentReference') },
    { what: 'style', count: styled ? 1 : 0 },
  ] as const;
  return { lines: spaced(lines), lost: lost.filter((item) => item.count) };
}

/** Lists the elements of a document that have a name. */
function tags(root: Document | Element, name: string): Element[] {
  return [...root.getElementsByTagNameNS(W, name)];
}

/** Finds the first element that has a name. */
function first(root: Element, name: string): Element | undefined {
  return tags(root, name)[0];
}

/** Tells whether an element repeats, for older programs, something already said. */
function isInsideFallback(element: Element): boolean {
  for (let at = element.parentElement; at; at = at.parentElement) {
    if (at.localName === 'Fallback') return true;
  }
  return false;
}

/** Reads the text of a paragraph, without what was deleted or belongs to a paragraph inside it. */
function textOf(paragraph: Element): string {
  let text = '';
  /** Reads an element and what it holds. */
  const read = (element: Element) => {
    for (const child of element.children) {
      if (child.localName === 't') text += child.textContent;
      else if (child.localName === 'tab') text += '\t';
      else if (child.localName === 'br' || child.localName === 'cr') text += '\n';
      else if (child.localName === 'noBreakHyphen') text += '-';
      else if (!['p', 'del', 'pPr', 'rPr', 'Fallback'].includes(child.localName)) read(child);
    }
  };
  read(paragraph);
  return text;
}

/** Finds which styles of the document are titles, by the name Word gives them in every language. */
function headingLevels(styles: Document | null): ReadonlyMap<string, number> {
  const levels = new Map<string, number>();
  if (!styles) return levels;
  const all = tags(styles, 'style');
  for (const style of all) {
    const name = first(style, 'name')?.getAttributeNS(W, 'val') ?? '';
    const heading = /^heading (\d)$/i.exec(name)?.[1];
    if (heading) levels.set(style.getAttributeNS(W, 'styleId') ?? '', Number(heading));
  }
  // A style made from a title is a title too.
  for (const style of all) {
    const id = style.getAttributeNS(W, 'styleId') ?? '';
    const parent = levels.get(first(style, 'basedOn')?.getAttributeNS(W, 'val') ?? '');
    if (parent !== undefined && !levels.has(id)) levels.set(id, parent);
  }
  return levels;
}

/** Separates two paragraphs that follow each other with an empty line, as Word shows them; lists stay together. */
function spaced(lines: readonly Line[]): readonly Line[] {
  /** Tells whether a line is an ordinary paragraph. */
  const isPlain = (line: Line | undefined) =>
    line?.level === null && line.text.trim() !== '' && !line.text.startsWith('• ');
  return lines.flatMap((line, at) =>
    isPlain(line) && isPlain(lines[at - 1]) ? [{ level: null, text: '' }, line] : [line],
  );
}

/** Finds the titles of a document that has no title style: short lines written larger than the rest, or « Chapter 3 ». */
function guessTitles(
  lines: readonly Line[],
  paragraphs: readonly Element[],
  styles: Document | null,
): readonly Line[] {
  /** Reads a size of letters, in half points. */
  const sizeIn = (element: Element | undefined) =>
    Number(element && first(element, 'sz')?.getAttributeNS(W, 'val')) || null;
  const ordinary = sizeIn(styles ? tags(styles, 'docDefaults')[0] : undefined) ?? 20;
  const styled = new Map(
    (styles ? tags(styles, 'style') : []).map((style) => [
      style.getAttributeNS(W, 'styleId'),
      sizeIn(style),
    ]),
  );
  const sizes = paragraphs.map((paragraph) => {
    const id = first(paragraph, 'pStyle')?.getAttributeNS(W, 'val') ?? '';
    const runs = tags(paragraph, 'r').filter((run) => textOf(run).trim());
    const own = runs.map((run) => sizeIn(first(run, 'rPr')) ?? styled.get(id) ?? ordinary);
    return own.length ? Math.min(...own) : 0;
  });
  // The size of the text is the one that holds the most letters.
  const letters = new Map<number, number>();
  lines.forEach(({ text }, at) =>
    letters.set(sizes[at]!, (letters.get(sizes[at]!) ?? 0) + text.length),
  );
  const [usual] = [...letters].reduce((most, size) => (size[1] > most[1] ? size : most), [0, -1]);
  /** Tells whether a line is short and clearly larger than the text. */
  const stands = ({ text }: Line, at: number) =>
    text.trim().length > 0 && text.length <= 100 && sizes[at]! >= usual * 1.15;
  const larger = [...new Set(sizes.filter((_, at) => stands(lines[at]!, at)))].sort(
    (a, b) => b - a,
  );
  if (!larger.length)
    return lines.map((line) => (line.text.includes('\n') ? line : linesOf(line.text)[0]!));
  return lines.map((line, at) =>
    stands(line, at) ? { ...line, level: larger.indexOf(sizes[at]!) + 1 } : line,
  );
}

type Packed = ReadonlyMap<string, () => Promise<Uint8Array>>;

/** Lists the files packed in a document: a .docx is a zip archive. */
function listFiles(bytes: Uint8Array<ArrayBuffer>): Packed {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let end = bytes.length - 22;
  while (end >= 0 && view.getUint32(end, true) !== 0x06054b50) end -= 1;
  if (end < 0) throw new Error('Not a zip archive');
  const files = new Map<string, () => Promise<Uint8Array>>();
  let at = view.getUint32(end + 16, true);
  for (let left = view.getUint16(end + 10, true); left > 0; left -= 1) {
    const method = view.getUint16(at + 10, true);
    const size = view.getUint32(at + 20, true);
    const [name, extra, comment] = [28, 30, 32].map((offset) => view.getUint16(at + offset, true));
    const start = view.getUint32(at + 42, true);
    const path = new TextDecoder().decode(bytes.subarray(at + 46, at + 46 + name!));
    files.set(path, () => {
      const from = start + 30 + view.getUint16(start + 26, true) + view.getUint16(start + 28, true);
      return unpack(bytes.slice(from, from + size), method);
    });
    at += 46 + name! + extra! + comment!;
  }
  return files;
}

/** Unpacks a file, stored as it is or compressed. */
async function unpack(packed: Uint8Array<ArrayBuffer>, method: number): Promise<Uint8Array> {
  if (method === 0) return packed;
  if (method !== 8) throw new Error('Unknown compression');
  const stream = new Response(packed).body!.pipeThrough(new DecompressionStream('deflate-raw'));
  const parts: Uint8Array[] = [];
  let total = 0;
  const reader = stream.getReader();
  for (let next = await reader.read(); !next.done; next = await reader.read()) {
    parts.push(next.value);
    total += next.value.length;
    if (total > MAX_UNZIPPED) throw new Error('Too large');
  }
  const whole = new Uint8Array(total);
  let at = 0;
  for (const part of parts) {
    whole.set(part, at);
    at += part.length;
  }
  return whole;
}

/** Reads one XML file of a document. */
async function xmlOf(files: Packed, path: string): Promise<Document | null> {
  const file = files.get(path);
  if (!file) return null;
  const text = new TextDecoder().decode(await file());
  const read = new DOMParser().parseFromString(text, 'application/xml');
  if (read.getElementsByTagName('parsererror').length) throw new Error('Broken XML');
  return read;
}
