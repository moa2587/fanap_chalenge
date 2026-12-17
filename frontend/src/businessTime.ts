import type { AttentionItem, BusinessCalendarConfig, Message } from './types';

const MINUTE_MS = 60_000;
const DAY_MS = 24 * 60 * MINUTE_MS;

function localDayStart(instantMs: number, utcOffsetMinutes: number): number {
  const local = new Date(instantMs + utcOffsetMinutes * MINUTE_MS);
  return Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate());
}

function localDateString(dayStartMs: number): string {
  return new Date(dayStartMs).toISOString().slice(0, 10);
}

export function businessMinutesBetween(
  startIso: string,
  end: Date,
  calendar: BusinessCalendarConfig,
): number {
  const startMs = Date.parse(startIso);
  const endMs = end.getTime();
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs)) {
    throw new RangeError('Business time calculation requires valid timestamps.');
  }
  if (endMs <= startMs) return 0;

  const offsetMs = calendar.utc_offset_minutes * MINUTE_MS;
  const localStartMs = startMs + offsetMs;
  const localEndMs = endMs + offsetMs;
  let dayStartMs = localDayStart(startMs, calendar.utc_offset_minutes);
  const lastDayStartMs = localDayStart(endMs, calendar.utc_offset_minutes);
  const businessWeekdays = new Set(calendar.business_weekdays);
  const holidays = new Set(calendar.holidays);
  let totalMs = 0;

  while (dayStartMs <= lastDayStartMs) {
    const weekday = (new Date(dayStartMs).getUTCDay() + 6) % 7;
    if (
      businessWeekdays.has(weekday) &&
      !holidays.has(localDateString(dayStartMs))
    ) {
      const opensAt = dayStartMs + calendar.business_start_minute * MINUTE_MS;
      const closesAt = dayStartMs + calendar.business_end_minute * MINUTE_MS;
      const overlapStart = Math.max(opensAt, localStartMs);
      const overlapEnd = Math.min(closesAt, localEndMs);
      if (overlapEnd > overlapStart) totalMs += overlapEnd - overlapStart;
    }
    dayStartMs += DAY_MS;
  }

  return totalMs / MINUTE_MS;
}

export function getAttentionItems(
  messages: Message[],
  now: Date,
  calendar: BusinessCalendarConfig,
): AttentionItem[] {
  const selected = messages
    .filter(
      (message) =>
        message.severity_hint === 'high' &&
        (!message.answered_at || Date.parse(message.answered_at) > now.getTime()) &&
        message.duplicate_of === null,
    )
    .map((message) => {
      const elapsedMinutes = businessMinutesBetween(message.received_at, now, calendar);
      const exactMinutesLeft = calendar.sla_business_minutes - elapsedMinutes;
      const displayMinutesLeft =
        exactMinutesLeft > 0 ? Math.ceil(exactMinutesLeft) : Math.floor(exactMinutesLeft);
      return {
        item: {
          message,
          business_minutes_left: displayMinutesLeft,
          is_urgent: elapsedMinutes >= calendar.sla_business_minutes,
        },
        exactMinutesLeft,
      };
    });

  selected.sort(
    (a, b) =>
      a.exactMinutesLeft - b.exactMinutesLeft ||
      Date.parse(a.item.message.received_at) - Date.parse(b.item.message.received_at) ||
      a.item.message.message_id.localeCompare(b.item.message.message_id),
  );

  return selected.map(({ item }) => item);
}
