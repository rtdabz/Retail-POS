export interface ChartLegendItem {
  key: string;
  label: string;
  color: string;
  dashed?: boolean;
  valueText?: string;
}

interface ChartLegendProps {
  items: ChartLegendItem[];
  className?: string;
}

/** Compact horizontal SaaS chart legend. */
export function ChartLegend({ items, className = '' }: ChartLegendProps) {
  return (
    <div className={`flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-zinc-500 ${className}`}>
      {items.map((item) => (
        <div key={item.key} className="inline-flex items-center gap-1.5">
          {item.dashed ? (
            <span
              className="h-0 w-3.5 border-t-2 border-dashed"
              style={{ borderColor: item.color }}
              aria-hidden="true"
            />
          ) : (
            <span
              className="h-2 w-2 shrink-0 rounded-full"
              style={{ backgroundColor: item.color }}
              aria-hidden="true"
            />
          )}
          <span className="text-zinc-600">{item.label}</span>
          {item.valueText && (
            <span className="font-medium text-zinc-900 tabular-nums">{item.valueText}</span>
          )}
        </div>
      ))}
    </div>
  );
}
