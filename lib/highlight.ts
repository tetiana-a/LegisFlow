export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function normalizeWhitespace(value: string): string {
  return value.replace(/\s+/g, ' ').trim();
}

/**
 * Returns HTML-escaped document text with risky clauses wrapped in <mark>.
 * Document text and model output are untrusted, so everything is escaped before markup is added.
 */
const SEVERITY_CLASS: Record<string, string> = { High: ' risk-high', Medium: ' risk-medium', Low: ' risk-low' };

export function buildHighlightedHtml(text: string, risks: { clause?: string; severity?: string }[]): string {
  if (!text?.trim()) return '';

  let html = escapeHtml(text);

  const marks = risks
    .map((r) => ({ clause: normalizeWhitespace(r.clause ?? ''), cls: SEVERITY_CLASS[r.severity ?? ''] ?? '' }))
    .filter((m) => m.clause)
    .sort((a, b) => b.clause.length - a.clause.length);

  for (const { clause, cls } of marks) {
    const regex = new RegExp(escapeRegExp(escapeHtml(clause)), 'gi');
    html = html.replace(regex, `<mark class="risk-highlight${cls}">$&</mark>`);
  }

  return html;
}
