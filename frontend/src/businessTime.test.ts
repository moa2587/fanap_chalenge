import { describe, expect, it } from 'vitest';
import { businessMinutesBetween, getAttentionItems } from './businessTime';
import type { BusinessCalendarConfig, Message } from './types';

const calendar: BusinessCalendarConfig = {
  sla_business_minutes: 120,
  utc_offset_minutes: 210,
  business_start_minute: 540,
  business_end_minute: 1020,
  business_weekdays: [0, 1, 2, 5, 6],
  holidays: ['2026-04-14'],
};

function message(
  messageId: string,
  receivedAt: string,
  overrides: Partial<Message> = {},
): Message {
  return {
    message_id: messageId,
    category: 'delivery',
    is_urgent: false,
    order_ref: null,
    duplicate_of: null,
    customer_id: 'C1',
    channel: 'web',
    received_at: receivedAt,
    answered_at: null,
    subject: '',
    body: '',
    severity: 'high',
    severity_hint: 'high',
    ...overrides,
  };
}

describe('businessMinutesBetween', () => {
  it('counts only the overlap with Tehran business hours', () => {
    expect(
      businessMinutesBetween(
        '2026-10-24T05:30:00Z',
        new Date('2026-10-24T07:30:00Z'),
        calendar,
      ),
    ).toBe(120);
  });

  it('skips Thursday and Friday between Wednesday and Saturday', () => {
    expect(
      businessMinutesBetween(
        '2026-10-21T12:30:00Z',
        new Date('2026-10-24T06:30:00Z'),
        calendar,
      ),
    ).toBe(120);
  });

  it('skips listed Tehran public holidays', () => {
    expect(
      businessMinutesBetween(
        '2026-04-13T12:30:00Z',
        new Date('2026-04-15T06:30:00Z'),
        calendar,
      ),
    ).toBe(120);
  });

  it('returns zero for a reversed interval', () => {
    expect(
      businessMinutesBetween(
        '2026-10-24T07:30:00Z',
        new Date('2026-10-24T05:30:00Z'),
        calendar,
      ),
    ).toBe(0);
  });
});

describe('getAttentionItems', () => {
  it('filters answered, duplicate, and non-high messages then sorts by SLA status', () => {
    const messages = [
      message('near', '2026-10-21T12:30:00Z'),
      message('overdue', '2026-10-21T11:30:00Z'),
      message('upcoming', '2026-10-24T05:30:00Z'),
      message('answered', '2026-10-21T11:30:00Z', {
        answered_at: '2026-10-21T12:00:00Z',
      }),
      message('answer-pending', '2026-10-21T12:00:00Z', {
        answered_at: '2026-10-24T07:00:00Z',
      }),
      message('duplicate', '2026-10-21T11:30:00Z', {
        duplicate_of: 'overdue',
      }),
      message('low', '2026-10-21T11:30:00Z', { severity_hint: 'low' }),
    ];

    const items = getAttentionItems(
      messages,
      new Date('2026-10-24T06:30:00Z'),
      calendar,
    );

    expect(items.map((item) => item.message.message_id)).toEqual([
      'overdue',
      'answer-pending',
      'near',
      'upcoming',
    ]);
    expect(items.map((item) => item.business_minutes_left)).toEqual([-60, -30, 0, 60]);
    expect(items.map((item) => item.is_urgent)).toEqual([true, true, true, false]);
  });
});
