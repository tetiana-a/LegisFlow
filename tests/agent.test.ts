import { describe, expect, it } from 'vitest';
import { MockLanguageModelV1 } from 'ai/test';
import { agentTools, CitationPool, MAX_AGENT_STEPS, runAgent, type AgentStep } from '@/lib/agent';
import { checkClauses } from '@/lib/analysis';
import type { LawChunk } from '@/lib/retrieval';

const chunk = (id: string, section = '§ 35'): LawChunk => ({
  chunk_id: id,
  source: 'cz-labour-code',
  source_title: 'Zákoník práce',
  section,
  paragraph: '1',
  heading: null,
  text: 'text',
  url: 'https://e-sbirka.gov.cz/sb/2006/262',
  score: 1,
  similarity: 0,
});

describe('CitationPool', () => {
  it('keeps first-pass ids and numbers new chunks after them, once each', () => {
    const pool = new CitationPool([{ ...chunk('a'), id: 'C1' }]);
    const added = pool.add([chunk('b'), chunk('a'), chunk('b')]);
    expect(added.map((c) => c.id)).toEqual(['C2', 'C1', 'C2']);
    expect(pool.all()).toHaveLength(2);
    expect(pool.get('C2')?.chunk_id).toBe('b');
  });
});

describe('agent tools (keyword search over the bundled corpus)', () => {
  it('search_law adds results to the pool and records the step', async () => {
    const pool = new CitationPool();
    const steps: AgentStep[] = [];
    const tools = agentTools(pool, steps);
    const found = (await tools.search_law.execute({ query: 'zkušební doba' }, { toolCallId: '1', messages: [] })) as { id: string; section: string }[];
    expect(found.length).toBeGreaterThan(0);
    expect(found.some((f) => f.section.startsWith('§ 35'))).toBe(true);
    expect(pool.all()).toHaveLength(found.length);
    expect(steps).toEqual([expect.objectContaining({ tool: 'search_law', input: 'zkušební doba', results: found.length })]);
  });

  it('get_section returns every paragraph of the cited section, and nothing for an unknown id', async () => {
    const pool = new CitationPool();
    const steps: AgentStep[] = [];
    const tools = agentTools(pool, steps);
    pool.add([{ ...chunk('cz-labour-code:§ 35(1)'), section: '§ 35' }]);
    const section = (await tools.get_section.execute({ id: 'C1' }, { toolCallId: '2', messages: [] })) as { section: string }[];
    expect(section.length).toBeGreaterThan(1);
    expect(section.every((p) => p.section.startsWith('§ 35'))).toBe(true);
    expect(await tools.get_section.execute({ id: 'C999' }, { toolCallId: '3', messages: [] })).toEqual([]);
  });
});

describe('runAgent', () => {
  it('stops after MAX_AGENT_STEPS even if the model keeps calling tools', async () => {
    let calls = 0;
    const model = new MockLanguageModelV1({
      doGenerate: async () => {
        calls++;
        return {
          rawCall: { rawPrompt: null, rawSettings: {} },
          finishReason: 'tool-calls',
          usage: { promptTokens: 1, completionTokens: 1 },
          toolCalls: [{ toolCallType: 'function', toolCallId: `t${calls}`, toolName: 'search_law', args: JSON.stringify({ query: 'dovolená' }) }],
        };
      },
    });
    const steps = await runAgent({ model, document: 'Zaměstnanec nemá nárok na dovolenou.', pool: new CitationPool() });
    expect(calls).toBe(MAX_AGENT_STEPS);
    expect(steps).toHaveLength(MAX_AGENT_STEPS);
  });

  it('ends when the model answers without calling a tool', async () => {
    const model = new MockLanguageModelV1({
      doGenerate: async () => ({
        rawCall: { rawPrompt: null, rawSettings: {} },
        finishReason: 'stop',
        usage: { promptTokens: 1, completionTokens: 1 },
        text: 'No risky clauses.',
      }),
    });
    expect(await runAgent({ model, document: 'Hello.', pool: new CitationPool() })).toEqual([]);
  });
});

describe('checkClauses', () => {
  const doc = 'The Provider may keep all personal data indefinitely.\nInvoices are due within 3 days.';
  it('keeps verbatim quotes, ignoring case, quotes and spacing', () => {
    const r = checkClauses([{ clause: '“the provider may keep all personal data   indefinitely.”' }], doc);
    expect(r).toEqual({ risks: [{ clause: '“the provider may keep all personal data   indefinitely.”' }], dropped: 0 });
  });
  it('drops quotes that are not in the document', () => {
    expect(checkClauses([{ clause: 'Invoices are due within 30 days.' }, { clause: '' }], doc).dropped).toBe(2);
  });
  it('accepts a long quote the model trimmed at the end', () => {
    expect(checkClauses([{ clause: 'The Provider may keep all personal data indefinitely, and more words the model added' }], doc).dropped).toBe(0);
  });
});
