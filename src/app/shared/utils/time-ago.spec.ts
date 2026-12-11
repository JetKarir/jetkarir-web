import { timeAgo } from './time-ago';

describe('timeAgo', () => {
  // the texts follow <html lang>, which other specs may leave in Indonesian
  beforeEach(() => (document.documentElement.lang = 'en'));

  const now = new Date('2026-12-11T12:00:00Z').getTime();
  const before = (ms: number) => new Date(now - ms).toISOString();

  it('counts minutes, hours and days, then shows the date', () => {
    expect(timeAgo(before(20_000), now)).toBe('Just now');
    expect(timeAgo(before(5 * 60_000), now)).toBe('5m ago');
    expect(timeAgo(before(3 * 3_600_000), now)).toBe('3h ago');
    expect(timeAgo(before(2 * 86_400_000), now)).toBe('2d ago');
    expect(timeAgo(before(30 * 86_400_000), now)).toContain('2026');
  });
});
