/**
 * Centralized Green-Dominant 60–30–10 SaaS Design System Tokens.
 * Keep TypeScript/Recharts/SVG consumers synchronized with `src/index.css` CSS variables.
 */
export const BRAND_TOKENS = {
  deepForest: '#14532D',
  primaryGreen: '#15803D',
  emerald: '#16A34A',
  lightGreen: '#DCFCE7',
  softGreen: '#F0FDF4',
  white: '#FFFFFF',
  textMain: '#1F2937',
  textSecondary: '#64748B',
  border: '#E2E8F0',
  error: '#DC2626',
  warning: '#D97706',
  neutralSoft: '#CBD5E1',
  gridLine: '#E2E8F0',
} as const;

export const CHART_GREEN_SERIES = [
  BRAND_TOKENS.primaryGreen, // #15803D
  BRAND_TOKENS.emerald, // #16A34A
  BRAND_TOKENS.deepForest, // #14532D
  '#4ADE80',
  BRAND_TOKENS.textSecondary, // #64748B
] as const;
