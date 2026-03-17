import type { RiskItem } from './types';

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function annotateText(text: string, risks: RiskItem[]): string {
  if (!text) return '';

  let annotated = text;
  const ordered = [...risks].sort((a, b) => b.clause.length - a.clause.length);

  for (const risk of ordered) {
    const clause = risk.matchedText || risk.clause;
    if (!clause || clause.length < 12) continue;

    const pattern = new RegExp(escapeRegExp(clause.trim()), 'i');
    const klass =
      risk.severity === 'High' ? 'risk-highlight risk-high' :
      risk.severity === 'Medium' ? 'risk-highlight risk-medium' :
      'risk-highlight risk-low';

    if (pattern.test(annotated)) {
      annotated = annotated.replace(pattern, (match) => `<mark class="${klass}">${match}</mark>`);
    }
  }

  return annotated.replace(/\n/g, '<br />');
}
