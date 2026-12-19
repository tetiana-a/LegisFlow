import mammoth from 'mammoth';
import pdfParse from 'pdf-parse';
import { MAX_PDF_PAGES } from './upload';

export async function extractDocumentText(fileName: string, bytes: Buffer): Promise<string> {
  const lower = fileName.toLowerCase();

  if (lower.endsWith('.pdf')) {
    const result = await pdfParse(bytes, { max: MAX_PDF_PAGES });
    return normalizeText(result.text);
  }

  if (lower.endsWith('.docx')) {
    const result = await mammoth.extractRawText({ buffer: bytes });
    return normalizeText(result.value);
  }

  if (lower.endsWith('.txt') || lower.endsWith('.md')) {
    return normalizeText(bytes.toString('utf-8'));
  }

  throw new Error('Unsupported file type. Please upload PDF, DOCX, TXT, or MD.');
}

export function normalizeText(input: string): string {
  return input
    .replace(/\r/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/[\t ]{2,}/g, ' ')
    .trim();
}

export function chunkText(text: string, chunkSize = 2500, overlap = 300): string[] {
  const cleaned = normalizeText(text);
  if (!cleaned) return [];

  const chunks: string[] = [];
  let cursor = 0;

  while (cursor < cleaned.length) {
    const end = Math.min(cleaned.length, cursor + chunkSize);
    chunks.push(cleaned.slice(cursor, end));
    if (end >= cleaned.length) break;
    cursor = Math.max(0, end - overlap);
  }

  return chunks;
}
