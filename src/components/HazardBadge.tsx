import type { HazardStatus, SeverityLevel } from '../types.ts';

export function SeverityIndicator({ severity }: { severity: SeverityLevel }) {
  const styles: Record<SeverityLevel, { dot: string; text: string }> = {
    High: { dot: 'bg-red-500', text: 'text-red-400' },
    Medium: { dot: 'bg-amber-500', text: 'text-amber-400' },
    Low: { dot: 'bg-emerald-500', text: 'text-emerald-400' },
  };
  const s = styles[severity];
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap ${s.text}`}>
      <span className={`w-1.5 h-1.5 rounded-xs ${s.dot}`} />
      {severity} Severity
    </span>
  );
}

export function StatusIndicator({ status }: { status: HazardStatus }) {
  const styles: Record<HazardStatus, { dot: string; text: string }> = {
    Pending: { dot: 'bg-amber-400', text: 'text-amber-300' },
    'Needs Review': { dot: 'bg-blue-400', text: 'text-blue-300' },
    Submitted: { dot: 'bg-emerald-400', text: 'text-emerald-300' },
    Repaired: { dot: 'bg-zinc-400', text: 'text-zinc-400' },
  };
  const s = styles[status];
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap ${s.text}`}>
      <span className={`w-1.5 h-1.5 rounded-xs ${s.dot}`} />
      {status}
    </span>
  );
}
