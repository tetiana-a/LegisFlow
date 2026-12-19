import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BM25Index, tokenize, type CorpusChunk } from '@/lib/lexical-search';
import corpus from '@/data/chunks.json';

const chunk = (id: string, text: string): CorpusChunk => ({
  chunk_id: id, source: 's', source_title: 'S', section: id, paragraph: null, heading: null,
  text, url: 'https://example.test', search_text: text,
});

describe('lexical search', () => {
  it('folds case and Czech diacritics like the Python tokenizer', () => {
    expect(tokenize('Výpovědní DOBA, § 51 a')).toEqual(['vypovedni', 'doba', '51']);
  });

  it('ranks the chunk sharing rare terms first and returns nothing without overlap', () => {
    const ix = new BM25Index([chunk('a', 'zkušební doba tři měsíce'), chunk('b', 'dovolená a mzda')]);
    expect(ix.search('zkusebni doba')[0].chunk_id).toBe('a');
    expect(ix.search('xyz')).toEqual([]);
  });

  it('returns cited sections from the bundled corpus for every sample question', () => {
    const ix = new BM25Index(corpus as CorpusChunk[]);
    const yaml = readFileSync('data/sample_questions.yaml', 'utf8');
    const queries = [...yaml.matchAll(/- query: "(.+)"/g)].map((m) => m[1]);
    expect(queries.length).toBe(10);
    for (const q of queries) {
      const hits = ix.search(q, 3);
      expect(hits.length, q).toBeGreaterThan(0);
      expect(hits[0].url).toMatch(/^https:\/\//);
    }
  });
});
