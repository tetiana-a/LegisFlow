import { z } from 'zod';

export const lawChunkSchema = z.object({
  chunk_id: z.string(),
  source: z.string(),
  source_title: z.string(),
  section: z.string(),
  paragraph: z.string().nullable(),
  heading: z.string().nullable(),
  text: z.string(),
  url: z.string().url(),
  score: z.number(),
  similarity: z.number(),
});
export type LawChunk = z.infer<typeof lawChunkSchema>;

const searchResponseSchema = z.object({ found: z.boolean(), results: z.array(lawChunkSchema) });

/**
 * Hybrid search via the Python retrieval service when RETRIEVAL_URL is set,
 * otherwise keyword (BM25) search over the bundled corpus.
 */
export async function searchLaw(query: string, k = 3, timeoutMs = 10_000): Promise<LawChunk[] | null> {
  const base = process.env.RETRIEVAL_URL;
  if (!base) return (await import('./lexical-search')).lexicalSearch(query, k);
  const res = await fetch(`${base.replace(/\/$/, '')}/search`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query: query.slice(0, 1000), k }),
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) throw new Error(`Retrieval service returned ${res.status}`);
  return searchResponseSchema.parse(await res.json()).results;
}

const sectionResponseSchema = z.object({
  paragraphs: z.array(
    z.object({
      id: z.string(),
      source_id: z.string(),
      section: z.string(),
      paragraph: z.string().nullable(),
      heading: z.string().nullable(),
      text: z.string(),
      url: z.string().url(),
    }),
  ),
});

/** All paragraphs of the section a chunk belongs to, in order (score 0: not ranked). */
export async function getLawSection(of: LawChunk, timeoutMs = 10_000): Promise<LawChunk[]> {
  const base = process.env.RETRIEVAL_URL;
  if (!base) return (await import('./lexical-search')).lexicalSection(of.source, of.section);
  const url = `${base.replace(/\/$/, '')}/sections/${encodeURIComponent(of.source)}/${encodeURIComponent(of.section)}`;
  const res = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) });
  if (res.status === 404) return [];
  if (!res.ok) throw new Error(`Retrieval service returned ${res.status}`);
  return sectionResponseSchema.parse(await res.json()).paragraphs.map((p) => ({
    chunk_id: p.id,
    source: p.source_id,
    source_title: of.source_title,
    section: p.section,
    paragraph: p.paragraph,
    heading: p.heading,
    text: p.text,
    url: p.url,
    score: 0,
    similarity: 0,
  }));
}
