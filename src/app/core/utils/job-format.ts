/** "Rp15–25 juta / bln" style salary label; null when the poster hides the salary or gave none. */
export function formatSalary(min?: number | null, max?: number | null, period = 'MONTHLY'): string | null {
  if (!min && !max) return null;
  const unit = { HOURLY: 'jam', DAILY: 'hari', MONTHLY: 'bln', YEARLY: 'thn' }[period] ?? 'bln';
  const short = (n: number) => {
    if (n >= 1_000_000) return `${+(n / 1_000_000).toFixed(1)}`;
    return n.toLocaleString('id-ID');
  };
  const big = (max ?? min ?? 0) >= 1_000_000;
  const range = min && max && min !== max ? `${short(min)}–${short(max)}` : short((max ?? min) as number);
  return `Rp${range}${big ? ' juta' : ''} / ${unit}`;
}

export function locationLabel(city?: string | null, province?: string | null): string {
  return [city, province].filter(Boolean).join(', ');
}
