import { formatPercent, formatCategory, formatDate } from './format';

describe('format helpers', () => {
  it('formats percentages', () => {
    expect(formatPercent(1, 4)).toContain('۲۵');
    expect(formatPercent(0, 0)).toContain('۰');
  });
  it('formats category labels', () => {
    expect(formatCategory('product_quality')).toBe('کیفیت کالا');
  });
  it('formats dates', () => {
    expect(formatDate('2024-03-01T10:15:00Z')).toContain('۱۴۰۲');
    expect(formatDate(null)).toBe('—');
  });
});
