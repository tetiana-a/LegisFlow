import { describe, expect, it } from 'vitest';
import { checkUpload, clientKey, RateLimiter, withTimeout } from '@/lib/upload';

const bytes = (s: string) => new TextEncoder().encode(s);

describe('checkUpload', () => {
  it('accepts files whose first bytes match their type', () => {
    expect(checkUpload('a.pdf', bytes('%PDF-1.7 ...'))).toBeNull();
    expect(checkUpload('a.docx', new Uint8Array([0x50, 0x4b, 0x03, 0x04, 1, 2]))).toBeNull();
    expect(checkUpload('a.txt', bytes('Smlouva o dílo – čl. 1'))).toBeNull();
  });

  it('rejects renamed or binary files and unknown types with 415', () => {
    expect(checkUpload('a.pdf', bytes('MZ\x90\x00 executable'))?.status).toBe(415);
    expect(checkUpload('a.txt', new Uint8Array([0x41, 0x00, 0x42]))?.status).toBe(415);
    expect(checkUpload('a.txt', new Uint8Array([0xc3, 0x28]))?.status).toBe(415); // invalid UTF-8
    expect(checkUpload('a.exe', bytes('%PDF-'))?.status).toBe(415);
  });

  it('rejects files over the size limit with 413', () => {
    expect(checkUpload('a.txt', bytes('x'.repeat(11)), 10)?.status).toBe(413);
  });
});

describe('RateLimiter', () => {
  it('allows `limit` requests per window and recovers after it', () => {
    const rl = new RateLimiter(2, 1000);
    expect([rl.allow('ip', 0), rl.allow('ip', 10), rl.allow('ip', 20)]).toEqual([true, true, false]);
    expect(rl.allow('other', 20)).toBe(true);
    expect(rl.allow('ip', 1015)).toBe(true);
  });
});

describe('helpers', () => {
  it('takes the first forwarded address as the client key', () => {
    expect(clientKey(new Headers({ 'x-forwarded-for': '203.0.113.7, 10.0.0.1' }))).toBe('203.0.113.7');
    expect(clientKey(new Headers())).toBe('unknown');
  });

  it('withTimeout rejects slow work and passes fast work through', async () => {
    await expect(withTimeout(new Promise(() => {}), 10)).rejects.toThrow('too long');
    await expect(withTimeout(Promise.resolve(5), 1000)).resolves.toBe(5);
  });
});
