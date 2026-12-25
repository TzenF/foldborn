import { STYLES, body, paragraph, word } from '../testing/word';
import { type Read, readDocument } from './documents';

describe('readDocument', () => {
  /** Reads a file that must be readable. */
  const read = async (file: File) => (await readDocument(file)) as Read;

  it.each([false, true])(
    'reads the titles and the accents of Word, compressed: %s',
    async (compress) => {
      const file = await word(
        {
          'word/document.xml': body(
            paragraph('L’épave', 'Titre1') +
              paragraph('Où « ça » brûle : œuvre, Noël &amp; cœur.') +
              paragraph('Le sas', 'Titre2') +
              paragraph('Fin', 'Mien'),
          ),
          'word/styles.xml': STYLES,
        },
        compress,
      );
      expect(await read(file)).toEqual({
        lines: [
          { level: 1, text: 'L’épave' },
          { level: null, text: 'Où « ça » brûle : œuvre, Noël & cœur.' },
          { level: 2, text: 'Le sas' },
          { level: 1, text: 'Fin' },
        ],
        lost: [],
      });
    },
  );

  it('keeps lists and line breaks, and says what it leaves out', async () => {
    const content =
      '<w:p><w:pPr><w:numPr/></w:pPr><w:r><w:rPr><w:b/></w:rPr><w:t>Une</w:t><w:br/><w:t>clé</w:t></w:r></w:p>' +
      '<w:p><w:r><w:drawing/></w:r><w:r><w:footnoteReference/></w:r><w:del><w:r><w:t>non</w:t></w:r></w:del></w:p>' +
      `<w:tbl><w:tr><w:tc>${paragraph('Case')}</w:tc></w:tr></w:tbl>`;
    const { lines, lost } = await read(await word({ 'word/document.xml': body(content) }));
    expect(lines.map(({ text }) => text)).toEqual(['• Une\nclé', '', 'Case']);
    expect(lost).toEqual([
      { what: 'pictures', count: 1 },
      { what: 'tables', count: 1 },
      { what: 'notes', count: 1 },
      { what: 'style', count: 1 },
    ]);
  });

  it('finds the titles that are only written larger', async () => {
    /** Writes a paragraph with letters of a size. */
    const sized = (text: string, size: number) =>
      `<w:p><w:r><w:rPr><w:sz w:val="${size}"/></w:rPr><w:t>${text}</w:t></w:r></w:p>`;
    const content =
      sized('Les pompes', 48) +
      sized('Neuf jours de silence dans les tuyaux.', 24) +
      sized('Le sas', 36) +
      sized('Quatre Noyés dorment sous l’eau, au fond.', 24);
    const { lines } = await read(await word({ 'word/document.xml': body(content) }));
    expect(lines.map(({ level }) => level)).toEqual([1, null, 2, null]);
  });

  it('finds the titles that only say so', async () => {
    const content =
      paragraph('Chapitre 1') +
      paragraph('Il fait noir.') +
      paragraph('Tout dort.') +
      paragraph('Chapitre 2');
    const { lines } = await read(await word({ 'word/document.xml': body(content) }));
    expect(lines.map(({ text }) => text)).toEqual([
      'Chapitre 1',
      'Il fait noir.',
      '',
      'Tout dort.',
      'Chapitre 2',
    ]);
    expect(lines.map(({ level }) => level)).toEqual([1, null, null, null, 1]);
  });

  it.each([
    ['UTF-8', new TextEncoder().encode('Forêt')],
    ['old Windows', new Uint8Array([70, 111, 114, 0xea, 116])],
    ['UTF-16', new Uint8Array([0xff, 0xfe, 70, 0, 111, 0, 114, 0, 0xea, 0, 116, 0])],
  ])('reads the accents of a text file written in %s', async (_, bytes) => {
    expect((await read(new File([bytes], 'forest.TXT'))).lines).toEqual([
      { level: null, text: 'Forêt' },
    ]);
  });

  it.each([
    ['story.doc', 'x', 'oldWord'],
    ['story.pdf', 'x', 'unknown'],
    ['story.docx', 'not a zip', 'broken'],
    ['story.txt', ' \n ', 'empty'],
  ])('refuses %s and says why', async (name, content, problem) => {
    expect(await readDocument(new File([content], name))).toBe(problem);
  });
});
