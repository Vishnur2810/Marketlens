import { FlaskConical } from 'lucide-react';

interface Props {
  isSampleData?: boolean;
  compact?: boolean;
}

export function SampleDataBadge({ isSampleData, compact = false }: Props) {
  if (!isSampleData) return null;

  return (
    <span
      title="Seeded sample record for demonstration (isSampleData: true)"
      className={`inline-flex items-center gap-1 rounded-md border border-amber-300/80 bg-amber-50 font-mono uppercase tracking-wider text-amber-900 ${
        compact ? 'px-1.5 py-0.5 text-[10px]' : 'px-2 py-0.5 text-[10.5px]'
      }`}
    >
      <FlaskConical className="w-3 h-3 shrink-0 text-amber-700" />
      Sample
    </span>
  );
}
