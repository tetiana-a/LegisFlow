import { describe, expect, it } from 'vitest';
import { buildLawQueries, collectCitations, formatLawContext, keepSupportedRisks, languageRule, MAX_QUERIES, SYSTEM_PROMPT, type Findings } from '@/lib/analysis';
import type { LawChunk } from '@/lib/retrieval';

const chunk = (id: string, score: number, extra: Partial<LawChunk> = {}): LawChunk => ({
  chunk_id: id,
  source: 'cz-labour-code',
  source_title: 'Zákoník práce',
  section: '§ 35',
  paragraph: '1',
  heading: 'Zkušební doba',
  text: 'text',
  url: 'https://www.e-sbirka.gov.cz/sb/2006/262',
  score,
  similarity: 0.5,
  ...extra,
});

describe('buildLawQueries', () => {
  it('caps the number of queries', () => {
    expect(buildLawQueries('word '.repeat(10000))).toHaveLength(MAX_QUERIES);
  });

  it('covers every passage of a document under the cap', () => {
    const doc = Array.from({ length: 20 }, (_, i) => `clause${i} `.repeat(80)).join('');
    const queries = buildLawQueries(doc);
    expect(queries.length).toBeLessThan(MAX_QUERIES);
    expect(queries.join('')).toContain('clause19');
  });
});

describe('collectCitations', () => {
  it('keeps only the best-scoring sections up to the limit', () => {
    const c = collectCitations([[chunk('a', 0.01), chunk('b', 0.03), chunk('c', 0.02)]], 2);
    expect(c.map((x) => x.chunk_id)).toEqual(['b', 'c']);
  });

  it('dedupes by chunk, keeps the best score and numbers by rank', () => {
    const c = collectCitations([[chunk('a', 0.01), chunk('b', 0.03)], [chunk('a', 0.05)]]);
    expect(c.map((x) => [x.id, x.chunk_id, x.score])).toEqual([
      ['C1', 'a', 0.05],
      ['C2', 'b', 0.03],
    ]);
  });
});

describe('formatLawContext', () => {
  it('says explicitly when nothing was found', () => {
    expect(formatLawContext([])).toMatch(/NO RELEVANT LAW/);
  });
  it('labels each section with its id and citation', () => {
    expect(formatLawContext(collectCitations([[chunk('a', 1)]]))).toContain('[C1] Zákoník práce, § 35 (1) — Zkušební doba');
  });
});

describe('keepSupportedRisks', () => {
  const findings: Findings = {
    documentType: 'Employment contract',
    documentLanguage: 'Czech',
    summary: '',
    noRelevantLaw: false,
    risks: [
      { clause: 'a', reason: 'r', severity: 'High', suggestion: 's', citations: ['C1', 'C9'] },
      { clause: 'b', reason: 'r', severity: 'Low', suggestion: 's', citations: ['C7'] },
      { clause: 'c', reason: 'r', severity: 'Low', suggestion: 's', citations: [] },
    ],
    observations: [],
  };

  it('drops risks without a retrieved citation and strips unknown ids', () => {
    const { risks, dropped } = keepSupportedRisks(findings, collectCitations([[chunk('a', 1)]]));
    expect(risks).toHaveLength(1);
    expect(risks[0].citations).toEqual(['C1']);
    expect(dropped).toBe(2);
  });

  it('drops everything when retrieval found nothing', () => {
    expect(keepSupportedRisks(findings, []).risks).toEqual([]);
  });
});

describe('languageRule', () => {
  it('names the chosen output language and falls back to English for unknown codes', () => {
    expect(languageRule('de')).toContain('in German');
    expect(languageRule('ru')).toContain('in Russian');
    expect(languageRule('<script>')).toContain('in English');
    expect(languageRule(null)).toContain('in English');
  });
  it('keeps quotes verbatim in the document language', () => {
    expect(languageRule('uk')).toMatch(/"quote" verbatim/);
  });
});

describe('SYSTEM_PROMPT', () => {
  it('forbids law references in observations', () => {
    expect(SYSTEM_PROMPT).toMatch(/observations/);
    expect(SYSTEM_PROMPT).toMatch(/never name, number or cite a law/i);
  });
});
