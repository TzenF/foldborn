/** The first bytes of what can be kept, written one character per byte. */
const STARTS = [
  ['\x89PNG\r\n\x1a\n', 'image/png'],
  ['\xff\xd8\xff', 'image/jpeg'],
  ['%PDF-', 'application/pdf'],
] as const;

/** Recognises a picture or a PDF from its first bytes, whatever its name claims. */
export function typeOf(content: Uint8Array): string | null {
  const start = String.fromCharCode(...content.subarray(0, 12));
  if (start.startsWith('RIFF') && start.endsWith('WEBP')) return 'image/webp';
  return STARTS.find(([bytes]) => start.startsWith(bytes))?.[1] ?? null;
}
