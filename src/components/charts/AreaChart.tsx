import { useId, type ReactNode } from 'react';
import {
  Area,
  CartesianGrid,
  AreaChart as RechartsAreaChart,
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

export interface AreaSeriesConfig {
  dataKey: string;
  name: string;
  color?: string;
  dashed?: boolean;
  showArea?: boolean;
  strokeWidth?: number;
}

interface AreaChartProps<T extends object> {
  data: T[];
  xKey: string;
  series: AreaSeriesConfig[];
  height?: number;
  yAxisFormatter?: (value: number) => string;
  tooltipValueFormatter?: (value: number, name?: string) => string;
  tooltipLabelFormatter?: (label: string, payloadItem?: Record<string, unknown>) => string;
  tooltipFooterRenderer?: (payloadItem: Record<string, unknown>) => ReactNode;
}

export function AreaChart<T extends object>({
  data,
  xKey,
  series,
  height = 230,
  yAxisFormatter = formatCurrencyCompact,
  tooltipValueFormatter,
  tooltipLabelFormatter,
  tooltipFooterRenderer,
}: AreaChartProps<T>) {
  const gradientPrefix = useId().replace(/:/g, '');
  const prefersReducedMotion = useReducedMotion();

  return (
    <ResponsiveContainer width="100%" height={height}>
      <RechartsAreaChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
        <defs>
          {series.map((s) => {
            const color = s.color ?? CHART_COLORS.brand;
            return (
              <linearGradient
                key={s.dataKey}
                id={`${gradientPrefix}-${s.dataKey}`}
                x1="0"
                y1="0"
                x2="0"
                y2="1"
              >
                <stop offset="0%" stopColor={color} stopOpacity={0.18} />
                <stop offset="100%" stopColor={color} stopOpacity={0.0} />
              </linearGradient>
            );
          })}
        </defs>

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
            <Area
              key={s.dataKey}
              type="monotone"
              dataKey={s.dataKey}
              name={s.name}
              stroke={color}
              strokeWidth={s.strokeWidth ?? (s.dashed ? 1.5 : 2.2)}
              strokeDasharray={s.dashed ? '4 3' : undefined}
              fill={s.showArea === false ? 'none' : `url(#${gradientPrefix}-${s.dataKey})`}
              fillOpacity={s.showArea === false ? 0 : 1}
              activeDot={{ r: 4, fill: color, stroke: '#ffffff', strokeWidth: 2 }}
              dot={{ r: 2.5, fill: '#ffffff', stroke: color, strokeWidth: 1.5 }}
              isAnimationActive={!prefersReducedMotion}
              animationDuration={CHART_ANIMATION_CONFIG.durationMs}
              animationEasing={CHART_ANIMATION_CONFIG.easing}
            />
          );
        })}
      </RechartsAreaChart>
    </ResponsiveContainer>
  );
}
