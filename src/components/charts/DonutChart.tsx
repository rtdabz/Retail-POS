import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { CATEGORY_PALETTE, CHART_ANIMATION_CONFIG } from '../analytics';
import { ChartLegend } from './ChartLegend';
import { ChartTooltip } from './ChartTooltip';

export interface DonutSlice {
  name: string;
  value: number;
  color?: string;
  supportingText?: string;
}

interface DonutChartProps {
  data: DonutSlice[];
  height?: number;
  centerLabel?: string;
  centerValue?: string;
  valueFormatter?: (value: number, name?: string) => string;
  showLegend?: boolean;
}

export function DonutChart({
  data,
  height = 200,
  centerLabel,
  centerValue,
  valueFormatter = (v) => v.toLocaleString('en-US'),
  showLegend = true,
}: DonutChartProps) {
  const prefersReducedMotion = useReducedMotion();

  const legendItems = data.map((slice, idx) => ({
    key: slice.name,
    label: slice.name,
    color: slice.color ?? CATEGORY_PALETTE[idx % CATEGORY_PALETTE.length],
    valueText: slice.supportingText ?? valueFormatter(slice.value),
  }));

  return (
    <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-center">
      <div className="relative h-[200px] w-[200px] shrink-0">
        <ResponsiveContainer width="100%" height={height}>
          <PieChart>
            <Pie
              data={data}
              dataKey="value"
              nameKey="name"
              cx="50%"
              cy="50%"
              innerRadius={56}
              outerRadius={80}
              paddingAngle={2}
              stroke="#ffffff"
              strokeWidth={2}
              isAnimationActive={!prefersReducedMotion}
              animationDuration={CHART_ANIMATION_CONFIG.durationMs}
              animationEasing={CHART_ANIMATION_CONFIG.easing}
            >
              {data.map((slice, idx) => (
                <Cell
                  key={slice.name}
                  fill={slice.color ?? CATEGORY_PALETTE[idx % CATEGORY_PALETTE.length]}
                />
              ))}
            </Pie>
            <Tooltip
              content={(props) => (
                <ChartTooltip
                  active={props.active}
                  payload={props.payload}
                  label={props.label}
                  valueFormatter={valueFormatter}
                />
              )}
            />
          </PieChart>
        </ResponsiveContainer>

        {(centerValue || centerLabel) && (
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
            {centerValue && (
              <span className="text-sm font-semibold text-zinc-900 tabular-nums">
                {centerValue}
              </span>
            )}
            {centerLabel && (
              <span className="text-[10.5px] font-medium text-zinc-500">{centerLabel}</span>
            )}
          </div>
        )}
      </div>

      {showLegend && (
        <div className="w-full flex-1 space-y-2.5">
          <ChartLegend items={legendItems} className="flex-col items-stretch gap-y-2" />
        </div>
      )}
    </div>
  );
}
