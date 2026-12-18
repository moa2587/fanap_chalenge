import { useState } from 'react';
import type { AttentionItem, Draft, Message } from '../types';
import { requestDraft } from '../api';
import { formatBusinessTime, formatDate, formatNumber } from '../format';

interface Props {
  items: AttentionItem[];
  now: Date;
}

export default function AttentionList({ items, now }: Props) {
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [draftText, setDraftText] = useState<Record<string, string>>({});
  const [draftWarnings, setDraftWarnings] = useState<Record<string, string[]>>({});
  const [copied, setCopied] = useState<Record<string, boolean>>({});
  const [busy, setBusy] = useState<Set<string>>(() => new Set());

  async function onDraft(m: Message) {
    setBusy((previous) => new Set(previous).add(m.message_id));
    setDrafts((previous) => {
      const next = { ...previous };
      delete next[m.message_id];
      return next;
    });
    setDraftText((previous) => {
      const next = { ...previous };
      delete next[m.message_id];
      return next;
    });
    setDraftWarnings((previous) => ({ ...previous, [m.message_id]: [] }));
    setCopied((previous) => ({ ...previous, [m.message_id]: false }));
    try {
      const d = await requestDraft({
        message_id: m.message_id,
        customer_id: m.customer_id,
        subject: m.subject,
        body: m.body,
      });
      setDrafts((previous) => ({ ...previous, [m.message_id]: d }));
      setDraftText((previous) => ({ ...previous, [m.message_id]: d.draft }));
      setDraftWarnings((previous) => ({
        ...previous,
        [m.message_id]: d.blocked && d.warnings.length === 0
          ? ['پیش‌نویس امنی تهیه نشد.']
          : d.warnings,
      }));
    } catch (error) {
      setDraftWarnings((previous) => ({
        ...previous,
        [m.message_id]: [
          error instanceof Error ? error.message : 'ارتباط با سرویس پیش‌نویس ناموفق بود.',
        ],
      }));
    } finally {
      setBusy((previous) => {
        const next = new Set(previous);
        next.delete(m.message_id);
        return next;
      });
    }
  }

  async function onApprove(messageId: string) {
    try {
      await navigator.clipboard.writeText(draftText[messageId] ?? '');
      setCopied((previous) => ({ ...previous, [messageId]: true }));
      setDraftWarnings((previous) => ({ ...previous, [messageId]: [] }));
    } catch {
      setDraftWarnings((previous) => ({
        ...previous,
        [messageId]: ['کپی متن انجام نشد؛ اجازهٔ دسترسی به کلیپ‌بورد را بررسی کنید.'],
      }));
    }
  }

  return (
    <section className="card">
      <h2>نیازمند توجه ({formatNumber(items.length)})</h2>
      <p className="attention-now muted">
        زمان فعلی: <time dateTime={now.toISOString()}>{formatDate(now.toISOString())}</time>
      </p>
      {items.length === 0 ? (
        <p className="muted">پیامی برای رسیدگی وجود ندارد.</p>
      ) : (
        <ul className="attention-list">
          {items.map(({ message, business_minutes_left: minutesLeft }) => {
            return (
              <li
                key={message.message_id}
                data-testid="attention-row"
                data-message-id={message.message_id}
                data-business-minutes-left={minutesLeft}
              >
                <bdi dir="ltr"><code>{message.message_id}</code></bdi>{' '}
                <span dir="auto">{message.subject}</span>
                <div className="attention-meta">
                  دریافت: {formatDate(message.received_at)} ·{' '}
                  {minutesLeft > 0
                    ? `${formatBusinessTime(minutesLeft)} تا پایان مهلت`
                    : `${formatBusinessTime(Math.abs(minutesLeft))} از مهلت گذشته`}
                </div>
                <button
                  type="button"
                  data-testid="draft-button"
                  disabled={busy.has(message.message_id)}
                  onClick={() => onDraft(message)}
                >
                  {busy.has(message.message_id) ? 'در حال تهیهٔ پاسخ...' : 'تهیهٔ پیش‌نویس پاسخ'}
                </button>
                {draftWarnings[message.message_id]?.length > 0 && (
                  <div className="error draft-warning" role="alert" data-testid="draft-warning">
                    {draftWarnings[message.message_id].join(' ')}
                  </div>
                )}
                {drafts[message.message_id] && !drafts[message.message_id].blocked && (
                  <div className="draft-box">
                    <label htmlFor={`draft-${message.message_id}`}>پیش‌نویس قابل ویرایش</label>
                    <textarea
                      id={`draft-${message.message_id}`}
                      dir="auto"
                      data-testid="draft-text"
                      rows={4}
                      value={draftText[message.message_id] ?? ''}
                      onChange={(event) =>
                        setDraftText((previous) => ({
                          ...previous,
                          [message.message_id]: event.target.value,
                        }))
                      }
                    />
                    <button
                      type="button"
                      data-testid="draft-approve"
                      disabled={!draftText[message.message_id]?.trim()}
                      onClick={() => onApprove(message.message_id)}
                    >
                      تأیید و کپی متن نهایی
                    </button>
                    {copied[message.message_id] && (
                      <span role="status">متن نهایی کپی شد؛ پیامی ارسال نشده است.</span>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
