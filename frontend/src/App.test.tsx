import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App';
import { analyze, requestDraft } from './api';
import type { AnalyzeResult } from './types';

vi.mock('./api', () => ({
  analyze: vi.fn(),
  requestDraft: vi.fn(),
}));

const analysis: AnalyzeResult = {
  total_unique_messages: 1,
  category_counts: {
    delivery: 1,
    payment: 0,
    refund: 0,
    product_quality: 0,
    account: 0,
    other: 0,
  },
  urgent_message_ids: [],
  business_calendar: {
    sla_business_minutes: 120,
    utc_offset_minutes: 210,
    business_start_minute: 540,
    business_end_minute: 1020,
    business_weekdays: [0, 1, 2, 5, 6],
    holidays: [],
  },
  messages: [
    {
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
    },
    {
      message_id: 'M1-resend',
      category: 'delivery',
      is_urgent: false,
      order_ref: null,
      duplicate_of: 'M1',
      customer_id: 'C1',
      channel: 'web',
      received_at: '2026-10-24T05:35:00Z',
      answered_at: null,
      subject: 'سفارش نرسیده',
      body: 'سفارشم نرسیده است',
      severity: 'high',
      severity_hint: 'high',
    },
  ],
};

describe('App live attention updates', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-10-24T05:30:00Z'));
    vi.mocked(analyze).mockResolvedValue(analysis);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.clearAllMocks();
  });

  it('updates countdowns locally without another API request', async () => {
    render(<App />);
    const file = new File(['csv'], 'messages.csv', { type: 'text/csv' });
    await act(async () => {
      fireEvent.change(screen.getByTestId('upload-input'), {
        target: { files: [file] },
      });
      fireEvent.click(screen.getByTestId('analyze-button'));
      await Promise.resolve();
    });

    expect(analyze).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('attention-row')).toHaveAttribute(
      'data-business-minutes-left',
      '120',
    );

    act(() => {
      vi.advanceTimersByTime(60_000);
    });

    expect(screen.getByTestId('attention-row')).toHaveAttribute(
      'data-business-minutes-left',
      '119',
    );
    expect(analyze).toHaveBeenCalledTimes(1);
    expect(requestDraft).not.toHaveBeenCalled();
  });

  it('sends the canonical attention message to the draft API', async () => {
    vi.mocked(requestDraft).mockResolvedValue({
      message_id: 'M1',
      draft: 'متوجه مشکل شما شدیم.',
      language: 'fa',
      blocked: false,
      warnings: [],
    });

    render(<App />);
    const file = new File(['csv'], 'messages.csv', { type: 'text/csv' });
    await act(async () => {
      fireEvent.change(screen.getByTestId('upload-input'), {
        target: { files: [file] },
      });
      fireEvent.click(screen.getByTestId('analyze-button'));
      await Promise.resolve();
    });

    expect(screen.getAllByTestId('attention-row')).toHaveLength(1);
    await act(async () => {
      fireEvent.click(screen.getByTestId('draft-button'));
      await Promise.resolve();
    });

    expect(screen.getByTestId('draft-text')).toHaveValue('متوجه مشکل شما شدیم.');
    expect(requestDraft).toHaveBeenCalledWith({
      message_id: 'M1',
      customer_id: 'C1',
      subject: 'سفارش نرسیده',
      body: 'سفارشم نرسیده است',
    });
  });

  it('uses the optional UTC date override for analysis and attention countdowns', async () => {
    render(<App />);
    const file = new File(['csv'], 'messages.csv', { type: 'text/csv' });
    fireEvent.change(screen.getByTestId('upload-input'), {
      target: { files: [file] },
    });
    fireEvent.change(screen.getByLabelText('زمان مرجع تحلیل (UTC، اختیاری)'), {
      target: { value: '2026-10-24T06:00' },
    });

    await act(async () => {
      fireEvent.click(screen.getByTestId('analyze-button'));
      await Promise.resolve();
    });

    expect(analyze).toHaveBeenCalledWith(file, '2026-10-24T06:00:00Z');
    expect(screen.getByTestId('attention-row')).toHaveAttribute(
      'data-business-minutes-left',
      '90',
    );
    expect(screen.getByText(/زمان فعلی:/)).toHaveTextContent('۱۴۰۵/۰۸/۰۲');
  });
});
