/** Upload and request limits for /api/analyze. Values are checked on the server; the client is untrusted. */

export const MAX_FILE_BYTES = (Number(process.env.MAX_FILE_SIZE_MB) || 10) * 1024 * 1024;
// About 60 pages of dense text; longer documents are rejected rather than silently cut.
export const MAX_TEXT_CHARS = 120_000;
export const MAX_PDF_PAGES = 50;
export const PARSE_TIMEOUT_MS = 20_000;

export type UploadError = { status: 413 | 415; message: string };

const startsWith = (bytes: Uint8Array, sig: number[]) => sig.every((b, i) => bytes[i] === b);

/** Checks size, extension and that the first bytes match the claimed type (no renamed executables). */
export function checkUpload(name: string, bytes: Uint8Array, maxBytes = MAX_FILE_BYTES): UploadError | null {
  if (bytes.length > maxBytes) {
    return { status: 413, message: `File is larger than ${Math.round(maxBytes / 1024 / 1024)} MB.` };
  }
  const ext = name.toLowerCase().split('.').pop();
  const ok =
    (ext === 'pdf' && startsWith(bytes, [0x25, 0x50, 0x44, 0x46, 0x2d])) || // %PDF-
    (ext === 'docx' && startsWith(bytes, [0x50, 0x4b, 0x03, 0x04])) || // ZIP container
    ((ext === 'txt' || ext === 'md') && isUtf8Text(bytes));
  return ok ? null : { status: 415, message: 'Unsupported or damaged file. Please upload PDF, DOCX, TXT or MD.' };
}

function isUtf8Text(bytes: Uint8Array): boolean {
  if (bytes.subarray(0, 8192).includes(0)) return false;
  try {
    new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    return true;
  } catch {
    return false;
  }
}

/** Rejects when `work` takes longer than `ms`; the caller answers with an error instead of hanging. */
export function withTimeout<T>(work: Promise<T>, ms = PARSE_TIMEOUT_MS): Promise<T> {
  let timer: ReturnType<typeof setTimeout>;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error('Reading the document took too long.')), ms);
  });
  return Promise.race([work, timeout]).finally(() => clearTimeout(timer));
}

/**
 * Sliding-window limit per client key (IP).
 * shortcut: memory of one server instance; serverless instances do not share it, so it slows
 * abuse rather than stopping it. Move to a shared store (e.g. Upstash Redis) before paid use.
 */
export class RateLimiter {
  private hits = new Map<string, number[]>();

  constructor(
    private limit = 10,
    private windowMs = 10 * 60_000,
  ) {}

  allow(key: string, now = Date.now()): boolean {
    const recent = (this.hits.get(key) ?? []).filter((t) => now - t < this.windowMs);
    if (recent.length >= this.limit) {
      this.hits.set(key, recent);
      return false;
    }
    recent.push(now);
    this.hits.set(key, recent);
    if (this.hits.size > 10_000) this.hits.delete(this.hits.keys().next().value as string); // bound memory
    return true;
  }
}

/** First address in x-forwarded-for (set by Vercel), else a shared bucket. */
export function clientKey(headers: Headers): string {
  return headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
}
