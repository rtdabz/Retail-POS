export function formatCurrency(value: number, decimals = 2): string {
  return `$${value.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}`;
}

export function formatCurrencyCompact(value: number): string {
  if (Math.abs(value) >= 1000) {
    const thousands = value / 1000;
    return `$${thousands.toFixed(thousands % 1 === 0 ? 0 : 1)}k`;
  }
  return `$${Math.round(value)}`;
}

export function formatPercent(value: number, decimals = 0): string {
  const safe = Number.isFinite(value) ? value : 0;
  return `${safe.toFixed(decimals)}%`;
}

export function formatQuantity(value: number, unit?: string): string {
  const formatted = value.toLocaleString('en-US');
  return unit ? `${formatted} ${unit}` : formatted;
}

export function formatWeightKg(value: number): string {
  return `${value.toLocaleString('en-US')} kg`;
}

export function formatShortDate(dateInput: Date | string): string {
  const date = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  if (Number.isNaN(date.getTime())) return String(dateInput);
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
  }).format(date);
}
