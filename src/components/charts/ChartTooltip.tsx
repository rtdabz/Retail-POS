import type { ReactNode } from 'react';
import type { TooltipPayload } from 'recharts';

export interface ChartTooltipProps {
  active?: boolean;
  payload?: TooltipPayload;
  label?: string | number;
  valueFormatter?: (value: number, name?: string) => string;
  labelFormatter?: (label: string, payloadItem?: Record<string, unknown>) => string;
  footerRenderer?: (payloadItem: Record<string, unknown>) => ReactNode;
}

/**
 * Standardized rounded SaaS chart tooltip (solid surface, zero backdrop-blur).
 */
export function ChartTooltip({
  active,
  payload,
  label,
  valueFormatter = (v) => v.toLocaleString('en-US'),
  labelFormatter,
  footerRenderer,
}: ChartTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;

  const firstRaw = (payload[0]?.payload ?? {}) as Record<string, unknown>;
  const resolvedLabel = labelFormatter
    ? labelFormatter(String(label ?? ''), firstRaw)
    : String(label ?? '');

  return (
    <div className="min-w-[176px] rounded-lg border border-[#E2E8F0] bg-white p-2.5 shadow-md">
      {resolvedLabel && (
        <div className="text-[11px] font-semibold text-[#1F2937]">{resolvedLabel}</div>
      )}

      <div className="mt-1.5 space-y-1 text-[11px] tabular-nums">
        {payload.map((entry, idx) => {
          const numericVal =
            typeof entry.value === 'number' ? entry.value : Number(entry.value ?? 0);
          const color = entry.color ?? '#16A34A';
          const name = String(entry.name ?? entry.dataKey ?? 'Value');

          return (
            <div key={`${name}-${idx}`} className="flex items-center justify-between gap-4">
              <span className="inline-flex items-center gap-1.5 text-[#64748B]">
                <span
                  className="h-2 w-2 shrink-0 rounded-full"
                  style={{ backgroundColor: color }}
                />
                <span>{name}</span>
              </span>
              <span className="font-semibold text-[#1F2937]">
                {valueFormatter(numericVal, name)}
              </span>
            </div>
          );
        })}

        {footerRenderer && (
          <div className="border-t border-[#E2E8F0]/80 pt-1 text-[#64748B]">
            {footerRenderer(firstRaw)}
          </div>
        )}
      </div>
    </div>
  );
}
