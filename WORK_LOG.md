# Work Log and Improvements

This file records completed work, code changes, validation results, and remaining challenge tasks.

## Completed work

- Read `README.md` and extracted the product requirements, business-hours and urgency rules, API/CLI contracts, and delivery requirements.
- Created an overall checklist covering message analysis, the dashboard, safe reply drafts, CLI compatibility, evaluation, and delivery.
- Noted that `frontend/package-lock.json` already had uncommitted changes before implementation. Those changes were left untouched.

## Task 1 — Message analysis

### Backend changes (implemented)

- **[`backend/app/ingest.py`](backend/app/ingest.py)**
  - Added Persian- and Arabic-digit normalization for local Jalali timestamps.
  - Added `_jalali_to_gregorian` for Jalali date conversion and validation.
  - Added `_parse_jalali_timestamp` to parse a local Jalali date/time and convert it to UTC using Tehran time.
  - Updated `parse_timestamps` to retain ISO-8601 UTC parsing and use the Jalali parser for other supported timestamp values. This recovers 18 valid evaluation rows that the previous parser discarded.

- **[`backend/app/sla.py`](backend/app/sla.py)**
  - Added the Tehran UTC+03:30 offset and changed business-day handling to Saturday through Wednesday, 09:00–17:00 Tehran time.
  - Added all 26 holidays specified for Jalali year 1405, mapped to Gregorian dates.
  - Updated `is_business_day` and `business_hours_between` to use the Tehran calendar and exclude non-working days and listed holidays.

- **[`backend/app/orders.py`](backend/app/orders.py)**
  - Updated `find_order_ref` to normalize Persian and Arabic digits before matching order IDs; returned IDs use standard Latin digits.

- **[`backend/tests/test_ingest.py`](backend/tests/test_ingest.py)**
  - Added tests for converting Persian-digit Jalali timestamps to UTC and loading a CSV row with a Jalali timestamp.

- **[`backend/tests/test_orders.py`](backend/tests/test_orders.py)**
  - Added coverage for Persian and Arabic digits in order IDs.

- **[`backend/tests/test_sla.py`](backend/tests/test_sla.py)**
  - Updated the weekend test for the Saturday–Wednesday workweek.
  - Added coverage for listed 1405 holidays, including holidays later in the year.

- **[`backend/tests/test_urgency.py`](backend/tests/test_urgency.py)**
  - Added tests confirming that exactly two business hours counts as urgent and an answered message is no longer urgent.

### Frontend changes

- **No frontend code was changed in Task 1.** This task corrected backend ingestion and business-calendar calculations.
- Frontend files relevant to upcoming dashboard work were reviewed but remain unchanged: [`frontend/src/App.tsx`](frontend/src/App.tsx), [`frontend/src/components/AttentionList.tsx`](frontend/src/components/AttentionList.tsx), [`frontend/src/api.ts`](frontend/src/api.ts), and [`frontend/src/components/MessagesTable.tsx`](frontend/src/components/MessagesTable.tsx).
- The pre-existing change in `frontend/package-lock.json` was not made or modified as part of this work.

### Validation

- `python -m pytest` in `backend/`: **21 tests passed**.
- Verified that all 26 listed Jalali 1405 holidays map to the Gregorian dates used by the business-hours calculation.
- Ran analysis on `data/eval_messages.csv` using its export time from `data/EXPORT_INFO.txt`: 332 rows with message IDs were processed, yielding 322 unique messages and 17 urgent messages. Two empty rows without message IDs were discarded by the existing input validation.
- The evaluation run used the keyword-based classifier and made no LLM requests.

### Not changed / limitations

- Existing category classification and duplicate-detection logic were reviewed but not changed in this task.
- The evaluation export has no ground-truth labels, so classification accuracy has not been measured and is not claimed.

## Remaining work

- Evaluate and improve category classification when reliable labels or other validation evidence are available.
- Complete the Persian RTL dashboard and live needs-attention list.
- Complete the draft API and safe reply workflow.
- Verify CLI compatibility and startup with Docker Compose.
- Generate `predictions.csv`, write `WRITEUP.md`, and prepare `AI_LOGS/`.
