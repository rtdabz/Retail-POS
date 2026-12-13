import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Boxes,
  PhilippinePeso,
  ReceiptText,
} from 'lucide-react';
import type { ComponentType } from 'react';
import type { KpiMetric } from '../../types/dashboard';

interface SummaryCardsProps {
  metrics: KpiMetric[];
}

const KPI_ICONS: Record<string, ComponentType<{ className?: string }>> = {
  'today-sales': PhilippinePeso,
  'total-transactions': ReceiptText,
  'products-in-stock': Boxes,
  'low-stock-items': AlertTriangle,
};

export function SummaryCards({ metrics }: SummaryCardsProps) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {metrics.map((metric, idx) => {
        const Icon = KPI_ICONS[metric.id] ?? PhilippinePeso;
        const isWarning = metric.tone === 'amber';
        const isEmerald = metric.tone === 'emerald';

        return (
          <div
            key={metric.id}
            style={{ animationDelay: `${idx * 40}ms` }}
            className="animate-saas-card flex flex-col justify-between rounded-xl border border-[#E2E8F0] bg-white p-4 shadow-[0_1px_2px_rgba(20,83,45,0.04)] transition-[border-color,box-shadow] duration-200 hover:border-[#16A34A]/40 hover:shadow-xs"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-[#64748B]">{metric.label}</span>
              <span
                className={`flex h-7 w-7 items-center justify-center rounded-lg ${
                  isWarning
                    ? 'bg-amber-50 text-[#D97706]'
                    : isEmerald
                    ? 'bg-[#DCFCE7] text-[#15803D]'
                    : 'bg-[#F0FDF4] text-[#14532D]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
              </span>
            </div>

            <div className="mt-2.5 flex flex-wrap items-baseline justify-between gap-2">
              <span className="text-2xl font-semibold tracking-[-0.025em] text-[#1F2937] tabular-nums">
                {metric.value}
              </span>
              <span
                className={`inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 text-[11px] font-medium ${
                  isWarning
                    ? 'bg-amber-50 text-[#D97706]'
                    : metric.trend === 'up'
                    ? 'bg-[#DCFCE7] text-[#15803D]'
                    : 'bg-[#F1F5F9] text-[#64748B]'
                }`}
              >
                {metric.trend === 'up' && <ArrowUpRight className="h-3 w-3" />}
                {metric.trend === 'down' && <ArrowDownRight className="h-3 w-3" />}
                {metric.delta}
              </span>
            </div>

            <p className="mt-2 border-t border-[#E2E8F0]/80 pt-2 text-[11.5px] text-[#64748B] tabular-nums">
              {metric.sublabel}
            </p>
          </div>
        );
      })}
    </div>
  );
}
