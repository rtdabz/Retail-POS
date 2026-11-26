import { BRAND_TOKENS, CHART_GREEN_SERIES } from '../../theme/tokens';

export const CHART_COLORS = {
  brand: BRAND_TOKENS.emerald, // #16A34A
  brandPrimary: BRAND_TOKENS.primaryGreen, // #15803D
  brandForest: BRAND_TOKENS.deepForest, // #14532D
  brandSoft: '#4ADE80',
  brandMuted: BRAND_TOKENS.lightGreen, // #DCFCE7
  slate: BRAND_TOKENS.textSecondary, // #64748B
  neutral: BRAND_TOKENS.textSecondary, // #64748B
  neutralSoft: BRAND_TOKENS.neutralSoft, // #CBD5E1
  amber: BRAND_TOKENS.warning, // #D97706 (semantic alert tone only)
  rose: BRAND_TOKENS.error, // #DC2626
  sky: BRAND_TOKENS.primaryGreen, // aligned to green palette
  grid: '#EEF6F0',
  axisText: BRAND_TOKENS.textSecondary,
  axisLine: BRAND_TOKENS.border,
} as const;

export const CATEGORY_PALETTE = CHART_GREEN_SERIES;

export type SemanticTone = 'brand' | 'success' | 'neutral' | 'warning' | 'danger';

export const PROGRESS_TONE_CLASSES: Record<
  SemanticTone,
  { fill: string; track: string; stroke: string; text: string; bgSoft: string }
> = {
  brand: {
    fill: 'bg-[#16A34A]',
    track: 'bg-[#DCFCE7]',
    stroke: BRAND_TOKENS.emerald,
    text: 'text-[#15803D]',
    bgSoft: 'bg-[#DCFCE7]',
  },
  success: {
    fill: 'bg-[#15803D]',
    track: 'bg-[#DCFCE7]',
    stroke: BRAND_TOKENS.primaryGreen,
    text: 'text-[#14532D]',
    bgSoft: 'bg-[#DCFCE7]',
  },
  neutral: {
    fill: 'bg-[#64748B]',
    track: 'bg-[#E2E8F0]/75',
    stroke: BRAND_TOKENS.textSecondary,
    text: 'text-[#1F2937]',
    bgSoft: 'bg-[#F1F5F9]',
  },
  warning: {
    fill: 'bg-[#D97706]',
    track: 'bg-[#F1F5F9]',
    stroke: BRAND_TOKENS.warning,
    text: 'text-[#D97706]',
    bgSoft: 'bg-amber-50',
  },
  danger: {
    fill: 'bg-[#DC2626]',
    track: 'bg-[#F1F5F9]',
    stroke: BRAND_TOKENS.error,
    text: 'text-[#DC2626]',
    bgSoft: 'bg-red-50',
  },
};

export const CHART_AXIS_TICK_STYLE = {
  fill: CHART_COLORS.axisText,
  fontSize: 11,
  fontFamily: 'Inter, sans-serif',
} as const;

export const CHART_ANIMATION_CONFIG = {
  durationMs: 650,
  easing: 'ease-out' as const,
} as const;

export const PROGRESS_ANIMATION_CONFIG = {
  durationMs: 950,
  startDelayMs: 220,
  easing: 'cubic-bezier(0.16, 1, 0.3, 1)' as const,
} as const;
