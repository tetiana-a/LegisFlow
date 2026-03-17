import type { Severity } from '@/lib/types';

export function RiskBadge({ severity }: { severity: Severity }) {
  const className =
    severity === 'High'
      ? 'bg-red-500/15 text-red-300 border-red-400/25'
      : severity === 'Medium'
        ? 'bg-amber-500/15 text-amber-300 border-amber-400/25'
        : 'bg-sky-500/15 text-sky-300 border-sky-400/25';

  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] ${className}`}>
      {severity}
    </span>
  );
}
