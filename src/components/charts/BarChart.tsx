import {
  Bar,
  CartesianGrid,
  BarChart as RechartsBarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import {
  CHART_ANIMATION_CONFIG,
  CHART_AXIS_TICK_STYLE,
  CHART_COLORS,
  formatCurrencyCompact,
} from '../analytics';
import { ChartTooltip } from './ChartTooltip';

export interface BarSeriesConfig {
  dataKey: string;
  name: string;
  color?: string;
  stackId?: string;
}

interface BarChartProps<T extends object> {
  data: T[];
  xKey: string;
  series: BarSeriesConfig[];
  height?: number;
  barSize?: number;
  yAxisFormatter?: (value: number) => string;
  tooltipValueFormatter?: (value: number, name?: string) => string;
}

export function BarChart<T extends object>({
  data,
  xKey,
  series,
  height = 230,
  barSize = 26,
  yAxisFormatter = formatCurrencyCompact,
  tooltipValueFormatter,
}: BarChartProps<T>) {
  const prefersReducedMotion = useReducedMotion();

  return (
    <ResponsiveContainer width="100%" height={height}>
      <RechartsBarChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke={CHART_COLORS.grid} strokeWidth={1} />

        <XAxis
          dataKey={xKey}
          axisLine={false}
          tickLine={false}
          tick={CHART_AXIS_TICK_STYLE}
          dy={6}
        />

        <YAxis
          axisLine={false}
          tickLine={false}
          tick={CHART_AXIS_TICK_STYLE}
          tickFormatter={yAxisFormatter}
          width={48}
        />

        <Tooltip
          cursor={{ fill: 'rgba(244, 244, 245, 0.7)' }}
          content={(props) => (
            <ChartTooltip
              active={props.active}
              payload={props.payload}
              label={props.label}
              valueFormatter={tooltipValueFormatter}
            />
          )}
        />

        {series.map((s) => (
          <Bar
            key={s.dataKey}
            dataKey={s.dataKey}
            name={s.name}
            stackId={s.stackId}
            fill={s.color ?? CHART_COLORS.brand}
            barSize={barSize}
            radius={[4, 4, 0, 0]}
            isAnimationActive={!prefersReducedMotion}
            animationDuration={CHART_ANIMATION_CONFIG.durationMs}
            animationEasing={CHART_ANIMATION_CONFIG.easing}
          />
        ))}
      </RechartsBarChart>
    </ResponsiveContainer>
  );
}
