import { useEffect, useMemo, useState } from 'react';
import { analyze } from './api';
import { getAttentionItems } from './businessTime';
import type { AnalyzeResult } from './types';
import UploadForm from './components/UploadForm';
import SummaryTiles from './components/SummaryTiles';
import CategoryBreakdown from './components/CategoryBreakdown';
import AttentionList from './components/AttentionList';
import MessagesTable from './components/MessagesTable';

export default function App() {
  const [result, setResult] = useState<AnalyzeResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(() => new Date());
  const [referenceNow, setReferenceNow] = useState<Date | null>(null);

  useEffect(() => {
    const updateTime = () => setNow(new Date());
    const intervalId = window.setInterval(updateTime, 60_000);
    document.addEventListener('visibilitychange', updateTime);
    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', updateTime);
    };
  }, []);

  const attentionItems = useMemo(
    () =>
      result
        ? getAttentionItems(
            result.messages,
            referenceNow ?? now,
            result.business_calendar,
          )
        : [],
    [result, now, referenceNow],
  );
  const urgentCount = attentionItems.filter((item) => item.is_urgent).length;
  const urgentMessageIds = useMemo(
    () =>
      new Set(
        attentionItems
          .filter((item) => item.is_urgent)
          .map((item) => item.message.message_id),
      ),
    [attentionItems],
  );

  async function handleSubmit(file: File, selectedNow?: string) {
    setLoading(true);
    setError(null);
    try {
      setResult(await analyze(file, selectedNow ?? new Date().toISOString()));
      setReferenceNow(selectedNow ? new Date(selectedNow) : null);
      setNow(new Date());
    } catch (e) {
      setResult(null);
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="container">
      <h1>داشبورد پشتیبانی بازارچه</h1>
      <p className="muted">گزارش پیام‌های پشتیبانی را بارگذاری کنید تا موارد نیازمند رسیدگی را ببینید.</p>
      <UploadForm onSubmit={handleSubmit} loading={loading} />
      {error && <p className="error">{error}</p>}
      {result && (
        <>
          <SummaryTiles total={result.total_unique_messages} urgent={urgentCount} />
          <CategoryBreakdown counts={result.category_counts} total={result.total_unique_messages} />
          <AttentionList items={attentionItems} now={referenceNow ?? now} />
          <MessagesTable messages={result.messages} urgentMessageIds={urgentMessageIds} />
        </>
      )}
    </main>
  );
}
