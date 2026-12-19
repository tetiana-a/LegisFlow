import { describe, expect, it } from 'vitest';
import { chunkText, extractDocumentText, normalizeText } from '@/lib/extract-text';

describe('normalizeText', () => {
  it('collapses CRs, blank lines and repeated spaces', () => {
    expect(normalizeText('a\r\r\r\rb\t\t c  ')).toBe('a\n\nb c');
  });
});

describe('chunkText', () => {
  it('returns no chunks for empty input', () => {
    expect(chunkText('   ')).toEqual([]);
  });

  it('splits with the requested overlap and covers the whole text', () => {
    const text = 'x'.repeat(25);
    const chunks = chunkText(text, 10, 2);
    expect(chunks.map((c) => c.length)).toEqual([10, 10, 9]);
    expect(chunks.join('').length).toBeGreaterThanOrEqual(text.length);
  });
});

describe('extractDocumentText', () => {
  it('reads plain text files', async () => {
    await expect(extractDocumentText('a.TXT', Buffer.from('hello\r\nworld'))).resolves.toBe('hello\n\nworld');
  });

  it('rejects unsupported extensions', async () => {
    await expect(extractDocumentText('a.exe', Buffer.from(''))).rejects.toThrow(/Unsupported/);
  });
});
