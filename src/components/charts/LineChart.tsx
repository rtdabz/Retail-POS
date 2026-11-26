import type { ReactNode } from 'react';
import {
  CartesianGrid,
  Line,
  LineChart as RechartsLineChart,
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
} from '../analytics';
import { ChartTooltip } from './ChartTooltip';

export interface LineSeriesConfig {
  dataKey: string;
  name: string;
  color?: string;
  dashed?: boolean;
  strokeWidth?: number;
}

interface LineChartProps<T extends object> {
  data: T[];
  xKey: string;
  series: LineSeriesConfig[];
  height?: number;
  yAxisFormatter?: (value: number) => string;
  tooltipValueFormatter?: (value: number, name?: string) => string;
  tooltipLabelFormatter?: (label: string, payloadItem?: Record<string, unknown>) => string;
  tooltipFooterRenderer?: (payloadItem: Record<string, unknown>) => ReactNode;
}

export function LineChart<T extends object>({
  data,
  xKey,
  series,
  height = 230,
  yAxisFormatter = (v) => v.toLocaleString('en-US'),
  tooltipValueFormatter,
  tooltipLabelFormatter,
  tooltipFooterRenderer,
}: LineChartProps<T>) {
  const prefersReducedMotion = useReducedMotion();

  return (
    <ResponsiveContainer width="100%" height={height}>
      <RechartsLineChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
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
          width={44}
        />

        <Tooltip
          cursor={{ stroke: CHART_COLORS.neutralSoft, strokeDasharray: '3 3', strokeWidth: 1 }}
          content={(props) => (
            <ChartTooltip
              active={props.active}
              payload={props.payload}
              label={props.label}
              valueFormatter={tooltipValueFormatter}
              labelFormatter={tooltipLabelFormatter}
              footerRenderer={tooltipFooterRenderer}
            />
          )}
        />

        {series.map((s) => {
          const color = s.color ?? CHART_COLORS.brand;
          return (
            <Line
              key={s.dataKey}
              type="monotone"
              dataKey={s.dataKey}
              name={s.name}
              stroke={color}
              strokeWidth={s.strokeWidth ?? 2}
              strokeDasharray={s.dashed ? '4 3' : undefined}
              dot={{ r: 2.5, fill: '#ffffff', stroke: color, strokeWidth: 1.5 }}
              activeDot={{ r: 4, fill: color, stroke: '#ffffff', strokeWidth: 2 }}
              isAnimationActive={!prefersReducedMotion}
              animationDuration={CHART_ANIMATION_CONFIG.durationMs}
              animationEasing={CHART_ANIMATION_CONFIG.easing}
            />
          );
        })}
      </RechartsLineChart>
    </ResponsiveContainer>
  );
}
