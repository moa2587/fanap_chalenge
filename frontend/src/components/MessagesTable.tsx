import { Fragment } from 'react';
import type { Message } from '../types';
import { formatCategory, formatChannel, formatDate, formatNumber } from '../format';

const MAX_ROWS = 200;

function highlightOrders(text: string) {
  const parts = text.split(/(BZ-[0-9]+)/g);
  return parts.map((part, index) =>
    /^BZ-[0-9]+$/.test(part) ? (
      <mark className="order-ref" dir="ltr" key={index}>
        {part}
      </mark>
    ) : (
      <Fragment key={index}>{part}</Fragment>
    ),
  );
}

interface Props {
  messages: Message[];
  urgentMessageIds: Set<string>;
}

export default function MessagesTable({ messages, urgentMessageIds }: Props) {
  const rows = messages.slice(0, MAX_ROWS);
  return (
    <section className="card">
      <h2>همهٔ پیام‌ها</h2>
      {messages.length > MAX_ROWS && (
        <p className="muted">
          نمایش {formatNumber(MAX_ROWS)} پیام از مجموع {formatNumber(messages.length)} پیام.
        </p>
      )}
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>شناسه</th><th>دسته‌بندی</th><th>وضعیت</th><th>سفارش</th>
              <th>مسیر دریافت</th><th>زمان دریافت</th><th>موضوع</th><th>متن پیام</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((m) => (
              <tr key={m.message_id}>
                <td dir="ltr">{m.message_id}</td>
                <td>{formatCategory(m.category)}</td>
                <td>{urgentMessageIds.has(m.message_id) ? 'فوری و معوق' : '—'}</td>
                <td dir="ltr">{m.order_ref ?? '—'}</td>
                <td>{formatChannel(m.channel)}</td>
                <td>{formatDate(m.received_at)}</td>
                <td dir="auto">{m.subject}</td>
                <td dir="auto" className="body-cell">{highlightOrders(m.body)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
