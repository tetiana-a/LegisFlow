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
export function buildHighlightedHtml(text: string, risks: { clause?: string }[]): string {
  if (!text?.trim()) return '';

  let html = escapeHtml(text);

  const clauses = risks
    .map((r) => normalizeWhitespace(r.clause ?? ''))
    .filter(Boolean)
    .sort((a, b) => b.length - a.length);

  for (const clause of clauses) {
    const regex = new RegExp(escapeRegExp(escapeHtml(clause)), 'gi');
    html = html.replace(regex, '<mark class="risk-highlight">$&</mark>');
  }

  return html;
}
