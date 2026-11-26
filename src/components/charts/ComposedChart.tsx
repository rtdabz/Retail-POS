import {
  Bar,
  CartesianGrid,
  Line,
  ComposedChart as RechartsComposedChart,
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

interface ComposedChartProps<T extends object> {
  data: T[];
  xKey: string;
  barKey: string;
  barName: string;
  lineKey: string;
  lineName: string;
  height?: number;
  barColor?: string;
  lineColor?: string;
  leftAxisFormatter?: (value: number) => string;
  rightAxisFormatter?: (value: number) => string;
  tooltipValueFormatter?: (value: number, name?: string) => string;
}

export function ComposedChart<T extends object>({
  data,
  xKey,
  barKey,
  barName,
  lineKey,
  lineName,
  height = 230,
  barColor = CHART_COLORS.brand,
  lineColor = CHART_COLORS.slate,
  leftAxisFormatter = formatCurrencyCompact,
  rightAxisFormatter = (v) => String(v),
  tooltipValueFormatter,
}: ComposedChartProps<T>) {
  const prefersReducedMotion = useReducedMotion();

  return (
    <ResponsiveContainer width="100%" height={height}>
      <RechartsComposedChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke={CHART_COLORS.grid} strokeWidth={1} />

        <XAxis
          dataKey={xKey}
          axisLine={false}
          tickLine={false}
          tick={CHART_AXIS_TICK_STYLE}
          dy={6}
        />

        <YAxis
          yAxisId="left"
          axisLine={false}
          tickLine={false}
          tick={CHART_AXIS_TICK_STYLE}
          tickFormatter={leftAxisFormatter}
          width={48}
        />

        <YAxis
          yAxisId="right"
          orientation="right"
          axisLine={false}
          tickLine={false}
          tick={CHART_AXIS_TICK_STYLE}
          tickFormatter={rightAxisFormatter}
          width={36}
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

        <Bar
          yAxisId="left"
          dataKey={barKey}
          name={barName}
          fill={barColor}
          barSize={24}
          radius={[4, 4, 0, 0]}
          isAnimationActive={!prefersReducedMotion}
          animationDuration={CHART_ANIMATION_CONFIG.durationMs}
          animationEasing={CHART_ANIMATION_CONFIG.easing}
        />

        <Line
          yAxisId="right"
          type="monotone"
          dataKey={lineKey}
          name={lineName}
          stroke={lineColor}
          strokeWidth={2}
          dot={{ r: 2.5, fill: '#ffffff', stroke: lineColor, strokeWidth: 1.5 }}
          activeDot={{ r: 4, fill: lineColor, stroke: '#ffffff', strokeWidth: 2 }}
          isAnimationActive={!prefersReducedMotion}
          animationDuration={CHART_ANIMATION_CONFIG.durationMs}
          animationEasing={CHART_ANIMATION_CONFIG.easing}
        />
      </RechartsComposedChart>
    </ResponsiveContainer>
  );
}
