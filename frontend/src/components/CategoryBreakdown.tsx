import { CATEGORIES, type Category } from '../types';
import { formatCategory, formatNumber, formatPercent } from '../format';

interface Props {
  counts: Record<Category, number>;
  total: number;
}

export default function CategoryBreakdown({ counts, total }: Props) {
  return (
    <section className="card">
      <h2>دسته‌بندی پیام‌ها</h2>
      <ul className="breakdown">
        {CATEGORIES.map((cat) => {
          const pct = total ? (counts[cat] / total) * 100 : 0;
          return (
            <li key={cat}>
              <span className="cat-name">{formatCategory(cat)}</span>
              <span className="bar">
                <span className="bar-fill" style={{ width: `${pct}%` }} />
              </span>
              <span className="cat-count">{formatNumber(counts[cat])}</span>
              <span className="cat-pct">{formatPercent(counts[cat], total)}</span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
