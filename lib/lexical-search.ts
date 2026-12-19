import type { LawChunk } from './retrieval';

/**
 * BM25 keyword search over the committed law corpus (data/chunks.json), run inside the web app.
 * Used when no RETRIEVAL_URL is set, so the demo needs no separate server.
 * Mirrors services/retrieval/retrieval/ranking.py (tokenize + BM25, k1=1.5, b=0.75).
 * shortcut: keyword-only, no semantic match and no relevance floor beyond "shares a term";
 * switch RETRIEVAL_URL to the hybrid Python service when a free host for it is available.
 */

export type CorpusChunk = Omit<LawChunk, 'score' | 'similarity'> & { search_text: string };

export function tokenize(text: string): string[] {
  const folded = text.toLowerCase().normalize('NFKD').replace(/\p{M}/gu, '');
  return (folded.match(/[\p{L}\p{N}_]+/gu) ?? []).filter((t) => t.length > 1);
}

export class BM25Index {
  private tf: Map<string, number>[];
  private lengths: number[];
  private avgdl: number;
  private idf = new Map<string, number>();

  constructor(
    private chunks: CorpusChunk[],
    private k1 = 1.5,
    private b = 0.75,
  ) {
    const tokens = chunks.map((c) => tokenize(c.search_text));
    this.lengths = tokens.map((t) => t.length);
    this.avgdl = this.lengths.reduce((a, n) => a + n, 0) / Math.max(tokens.length, 1);
    this.tf = tokens.map((toks) => {
      const m = new Map<string, number>();
      for (const t of toks) m.set(t, (m.get(t) ?? 0) + 1);
      return m;
    });
    const df = new Map<string, number>();
    for (const m of this.tf) for (const t of m.keys()) df.set(t, (df.get(t) ?? 0) + 1);
    const n = tokens.length;
    for (const [t, f] of df) this.idf.set(t, Math.log(1 + (n - f + 0.5) / (f + 0.5)));
  }

  search(query: string, k = 3): LawChunk[] {
    const terms = tokenize(query);
    const scored: { i: number; score: number }[] = [];
    this.tf.forEach((tf, i) => {
      const norm = this.k1 * (1 - this.b + (this.b * this.lengths[i]) / (this.avgdl || 1));
      let score = 0;
      for (const t of terms) {
        const f = tf.get(t);
        if (f) score += ((this.idf.get(t) ?? 0) * f * (this.k1 + 1)) / (f + norm);
      }
      if (score > 0) scored.push({ i, score });
    });
    scored.sort((a, b) => b.score - a.score || a.i - b.i);
    return scored.slice(0, k).map(({ i, score }) => {
      const { search_text: _unused, ...chunk } = this.chunks[i];
      void _unused;
      // similarity is 0 in keyword mode: there is no embedding to compare.
      return { ...chunk, score: Math.round(score * 1e6) / 1e6, similarity: 0 };
    });
  }
}

let corpus: Promise<CorpusChunk[]> | undefined;
let index: Promise<BM25Index> | undefined;
const loadCorpus = () => (corpus ??= import('@/data/chunks.json').then((m) => m.default as CorpusChunk[]));

export function lexicalSearch(query: string, k = 3): Promise<LawChunk[]> {
  index ??= loadCorpus().then((chunks) => new BM25Index(chunks));
  return index.then((ix) => ix.search(query, k));
}

/** Paragraphs of one section in corpus order. */
export async function lexicalSection(source: string, section: string): Promise<LawChunk[]> {
  return (await loadCorpus())
    .filter((c) => c.source === source && c.section === section)
    .map(({ search_text: _unused, ...c }) => {
      void _unused;
      return { ...c, score: 0, similarity: 0 };
    });
}
