import type { ReactNode } from 'react';

interface StatTileProps {
  label: string;
  value: string | number;
  trailing?: ReactNode;
  sublabel?: string;
}

export function StatTile({ label, value, trailing, sublabel }: StatTileProps) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-white px-4 py-3 shadow-[0_1px_2px_rgba(20,83,45,0.04)]">
      <div className="min-w-0">
        <div className="text-xs font-medium text-[#64748B]">{label}</div>
        <div className="mt-0.5 text-xl font-semibold tracking-tight text-[#1F2937] tabular-nums">
          {value}
        </div>
        {sublabel && <div className="mt-0.5 text-[11px] text-[#64748B]">{sublabel}</div>}
      </div>
      {trailing && <div className="shrink-0">{trailing}</div>}
    </div>
  );
}
