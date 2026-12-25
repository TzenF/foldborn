/** Packs files into a Word document, without compressing them unless asked. */
export async function word(files: Record<string, string>, compress = false): Promise<File> {
  const text = new TextEncoder();
  const parts: Uint8Array<ArrayBuffer>[] = [];
  const index: Uint8Array<ArrayBuffer>[] = [];
  let at = 0;
  /** Writes numbers of two or four bytes. */
  const bytes = (...numbers: readonly [value: number, size: 2 | 4][]) => {
    const list = numbers.flatMap(([value, size]) =>
      Array.from({ length: size }, (_, byte) => (value >>> (8 * byte)) & 255),
    );
    return new Uint8Array(list);
  };
  for (const [name, content] of Object.entries(files)) {
    const path = text.encode(name);
    const plain = text.encode(content);
    const data = compress ? await deflate(plain) : plain;
    const method = compress ? 8 : 0;
    const common: readonly [number, 2 | 4][] = [
      [20, 2],
      [0, 2],
      [method, 2],
      [0, 4],
      [0, 4],
      [data.length, 4],
      [plain.length, 4],
      [path.length, 2],
      [0, 2],
    ];
    index.push(
      bytes([0x02014b50, 4], [20, 2], ...common, [0, 2], [0, 2], [0, 2], [0, 4], [at, 4]),
      path,
    );
    const head = bytes([0x04034b50, 4], ...common);
    parts.push(head, path, data);
    at += head.length + path.length + data.length;
  }
  const size = index.reduce((sum, part) => sum + part.length, 0);
  const count = Object.keys(files).length;
  const end = bytes([0x06054b50, 4], [0, 4], [count, 2], [count, 2], [size, 4], [at, 4], [0, 2]);
  return new File([...parts, ...index, end], 'My story.docx');
}

/** Compresses bytes the way Word does. */
async function deflate(plain: Uint8Array<ArrayBuffer>): Promise<Uint8Array<ArrayBuffer>> {
  const stream = new Response(plain).body!.pipeThrough(new CompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

/** Writes the main part of a Word document. */
export function body(content: string): string {
  return `<?xml version="1.0"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${content}</w:body></w:document>`;
}

/** Writes a paragraph, with a style if it has one. */
export function paragraph(text: string, style = ''): string {
  const look = style ? `<w:pPr><w:pStyle w:val="${style}"/></w:pPr>` : '';
  return `<w:p>${look}<w:r><w:t xml:space="preserve">${text}</w:t></w:r></w:p>`;
}

/** The styles of a French Word: titles are called « Titre1 » there, and « heading 1 » for programs. */
export const STYLES = `<?xml version="1.0"?><w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:style w:styleId="Titre1"><w:name w:val="heading 1"/></w:style><w:style w:styleId="Titre2"><w:name w:val="heading 2"/></w:style><w:style w:styleId="Mien"><w:name w:val="Mien"/><w:basedOn w:val="Titre1"/></w:style></w:styles>`;
