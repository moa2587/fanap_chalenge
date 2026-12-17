import { render, screen } from '@testing-library/react';
import SummaryTiles from './components/SummaryTiles';
import CategoryBreakdown from './components/CategoryBreakdown';
import AttentionList from './components/AttentionList';
import MessagesTable from './components/MessagesTable';
import type { AttentionItem, Message } from './types';

describe('SummaryTiles', () => {
  it('shows totals', () => {
    render(<SummaryTiles total={1200} urgent={7} />);
    expect(screen.getByTestId('urgent')).toHaveTextContent('۷');
  });
});

describe('CategoryBreakdown', () => {
  it('renders all six categories when all are present', () => {
    const counts = { delivery: 4, payment: 2, refund: 1, product_quality: 1, account: 1, other: 1 };
    render(<CategoryBreakdown counts={counts} total={10} />);
    expect(screen.getAllByRole('listitem')).toHaveLength(6);
    expect(screen.getByText(/۴۰/)).toBeInTheDocument();
  });
});

describe('AttentionList', () => {
  it('exposes business minutes and shows Persian labels', () => {
    const message: Message = {
      message_id: 'M1',
      category: 'delivery',
      is_urgent: false,
      order_ref: null,
      duplicate_of: null,
      customer_id: 'C1',
      channel: 'web',
      received_at: '2026-10-24T05:30:00Z',
      answered_at: null,
      subject: 'سفارش نرسیده',
      body: 'سفارشم نرسیده است',
      severity: 'high',
      severity_hint: 'high',
    };
    const items: AttentionItem[] = [
      { message, business_minutes_left: -35, is_urgent: true },
    ];

    render(
      <AttentionList
        items={items}
        now={new Date('2026-10-24T07:30:00Z')}
      />,
    );

    expect(screen.getByRole('heading', { name: 'نیازمند توجه (۱)' })).toBeInTheDocument();
    expect(screen.getByTestId('attention-row')).toHaveAttribute(
      'data-business-minutes-left',
      '-35',
    );
    expect(screen.getByText('تهیهٔ پیش‌نویس پاسخ')).toBeInTheDocument();
  });
});

describe('MessagesTable', () => {
  it('renders customer message content as text instead of interpreting HTML', () => {
    const message: Message = {
      message_id: 'M1',
      category: 'delivery',
      is_urgent: false,
      order_ref: null,
      duplicate_of: null,
      customer_id: 'C1',
      channel: 'web',
      received_at: '2026-10-24T05:30:00Z',
      answered_at: null,
      subject: 'موضوع',
      body: '<img src=x onerror=alert(1)> BZ-12345',
      severity: 'low',
      severity_hint: 'low',
    };

    render(<MessagesTable messages={[message]} urgentMessageIds={new Set()} />);

    expect(screen.queryByRole('img')).not.toBeInTheDocument();
    expect(screen.getByText('<img src=x onerror=alert(1)>')).toBeInTheDocument();
    expect(screen.getByText('BZ-12345').tagName).toBe('MARK');
  });
});
