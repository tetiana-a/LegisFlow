import { describe, expect, it } from 'vitest';
import { buildHighlightedHtml, escapeHtml } from '@/lib/highlight';

describe('escapeHtml', () => {
  it('escapes all HTML-significant characters', () => {
    expect(escapeHtml(`<a href="x">'&'</a>`)).toBe('&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;');
  });
});

describe('buildHighlightedHtml', () => {
  it('returns empty string for blank text', () => {
    expect(buildHighlightedHtml('   ', [{ clause: 'x' }])).toBe('');
  });

  it('wraps a matching clause case-insensitively', () => {
    const html = buildHighlightedHtml('The Employer may terminate at any time.', [{ clause: 'employer may terminate' }]);
    expect(html).toBe('The <mark class="risk-highlight">Employer may terminate</mark> at any time.');
  });

  it('matches clauses whose whitespace differs from the document', () => {
    const html = buildHighlightedHtml('pay within 90 days', [{ clause: '  within\n90   days ' }]);
    expect(html).toContain('<mark class="risk-highlight">within 90 days</mark>');
  });

  it('never lets document text or clauses inject markup', () => {
    const doc = 'Clause <img src=x onerror=alert(1)> applies.';
    const html = buildHighlightedHtml(doc, [{ clause: '<img src=x onerror=alert(1)>' }]);
    expect(html).not.toContain('<img');
    expect(html).toContain('<mark class="risk-highlight">&lt;img src=x onerror=alert(1)&gt;</mark>');
  });

  it('treats regex characters in clauses literally', () => {
    const html = buildHighlightedHtml('Fee is (10%) + VAT.', [{ clause: '(10%) + VAT' }]);
    expect(html).toBe('Fee is <mark class="risk-highlight">(10%) + VAT</mark>.');
  });

  it('adds a colour class per severity and ignores unknown severities', () => {
    const html = buildHighlightedHtml('a bad term and a mild term', [
      { clause: 'bad term', severity: 'High' },
      { clause: 'mild term', severity: '" onmouseover="x' },
    ]);
    expect(html).toBe(
      'a <mark class="risk-highlight risk-high">bad term</mark> and a <mark class="risk-highlight">mild term</mark>',
    );
  });

  it('ignores empty clauses', () => {
    expect(buildHighlightedHtml('abc', [{ clause: '' }, {}])).toBe('abc');
  });
});
