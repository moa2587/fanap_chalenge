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

## Task 2 — Persian RTL dashboard and live Needs Attention list

### Backend changes

- **[`backend/app/sla.py`](backend/app/sla.py)**
  - Added `BusinessCalendarConfig` and `get_business_calendar_config()` to serialize the existing SLA duration, Tehran UTC offset, business hours, weekdays, and 1405 holiday dates.
- **[`backend/app/api.py`](backend/app/api.py)**
  - Added `business_calendar` to the initial `/api/analyze` response using the active backend settings. The CLI report schema remains unchanged.
- **[`backend/tests/test_api.py`](backend/tests/test_api.py)**
  - Added assertions for the calendar settings returned by the API.

### Frontend changes

- **[`frontend/index.html`](frontend/index.html)**
  - Set the document language to Persian, page direction to RTL, and translated the browser tab title.
- **[`frontend/src/App.tsx`](frontend/src/App.tsx)**
  - Added a local clock refreshed once per minute and on page visibility changes.
  - Derives attention rows and overdue count from the loaded messages; timer ticks do not call the analysis or draft APIs.
  - Uses the browser's current time for analysis instead of an optional manually entered time.
- **[`frontend/src/businessTime.ts`](frontend/src/businessTime.ts)**
  - Added business-minute calculation using the calendar configuration returned by the API.
  - Filters for high-severity, unanswered, canonical messages; sorts the most overdue first and computes each row's integer minutes remaining.
- **[`frontend/src/components/MessagesTable.tsx`](frontend/src/components/MessagesTable.tsx)**
  - Renders message text through React rather than interpreting customer-provided content as HTML; order references remain highlighted safely.
- **[`frontend/src/types.ts`](frontend/src/types.ts)**
  - Added types for the returned business calendar and derived attention rows.
- **[`frontend/src/components/AttentionList.tsx`](frontend/src/components/AttentionList.tsx)**
  - Renders all qualifying messages, live remaining/overdue business time, the current time, and localized draft controls while retaining the QA row attributes.
- **[`frontend/src/components/SummaryTiles.tsx`](frontend/src/components/SummaryTiles.tsx)**
  - Localized the summary labels and displays the live overdue count with Persian digits.
- **[`frontend/src/components/UploadForm.tsx`](frontend/src/components/UploadForm.tsx)**
  - Localized the upload controls and replaced browser-native file-picker text with a Persian file-selection control.
- **[`frontend/src/components/CategoryBreakdown.tsx`](frontend/src/components/CategoryBreakdown.tsx)**
  - Localized category labels, counts, and percentages; handles an empty total without producing `NaN`.
- **[`frontend/src/components/MessagesTable.tsx`](frontend/src/components/MessagesTable.tsx)**
  - Localized table headings, channel names, dates, and live urgency status; keeps IDs and order references LTR.
- **[`frontend/src/format.ts`](frontend/src/format.ts)**
  - Added Persian number, percentage, category, channel, date, and business-duration formatters using the Persian calendar and Tehran timezone.
- **[`frontend/src/api.ts`](frontend/src/api.ts)**
  - Localized analysis and draft request error messages.
- **[`frontend/src/styles.css`](frontend/src/styles.css)**
  - Applied RTL-aware alignment and logical spacing, plus responsive summary tiles and the custom file picker.

### Tests and visual validation

- **[`frontend/src/businessTime.test.ts`](frontend/src/businessTime.test.ts)**: added tests for business-hour boundaries, weekend/holiday skipping, filtering (including future-dated answers), sorting, and SLA threshold behavior.
- **[`frontend/src/App.test.tsx`](frontend/src/App.test.tsx)**: verified that the countdown updates after one minute without another analysis or draft request.
- **[`frontend/src/components.test.tsx`](frontend/src/components.test.tsx)** and **[`frontend/src/format.test.ts`](frontend/src/format.test.ts)**: updated localization assertions and added attention-row and safe customer-content rendering coverage.
- `npm test` in `frontend/`: **13 tests passed**.
- `npm run build` in `frontend/`: **passed**.
- `python -m pytest` in `backend/`: **21 tests passed**.
- Visually checked the RTL dashboard with a mocked analysis response; no real CSV upload or LLM request was made for this check.
- During visual verification, port `5173` was already occupied, so Vite served the updated frontend temporarily on `127.0.0.1:5174`. That temporary server was stopped after verification. The existing app at `localhost:5173` was an older Docker-served build; rebuild it with `docker compose up --build` to see the updated interface there.

### Not changed / limitations

- Existing category classification and duplicate-detection logic were reviewed but not changed in this task.
- The evaluation export has no ground-truth labels, so classification accuracy has not been measured and is not claimed.
- The dashboard analyze route initially prefetched drafts; Task 3 below removes that behavior so draft generation only happens after a click.

## Task 3 — Draft API and safe reply workflow

### Backend changes

- **[`backend/app/analysis.py`](backend/app/analysis.py)**
  - Removed the unused `prefetch_drafts` path and its draft-prefetch call. CLI analysis output remains unchanged.
- **[`backend/app/api.py`](backend/app/api.py)**
  - Removed draft prefetch from `/api/analyze`; generation now occurs only through the explicit `/api/draft` endpoint.
  - Preserved the draft request fields and response envelope.
- **[`backend/app/drafts.py`](backend/app/drafts.py)**
  - Added a separate system prompt and sends customer subject/body as JSON in the user message, explicitly treating them as untrusted input.
  - Uses the model's `fa`/`en` language result, checks it against the detected customer language, including common Finglish markers.
  - Rejects malformed, empty, wrong-language, financial, amount, date, and time-related output. Rejected drafts return `blocked: true`, an empty `draft`, and a localized warning.
  - Returns the same blocked response if the LLM is not configured, times out, is unavailable, or returns an invalid response. Draft requests are capped at 10 seconds, or the smaller configured timeout.
  - Removed the process-local message-ID-only draft cache to avoid stale drafts; no draft is pre-generated.
- **[`backend/app/llm.py`](backend/app/llm.py)**
  - Updated `complete_text()` to send separate system and user roles and to raise a defined error for malformed/non-text provider responses.
- **[`backend/tests/test_drafts.py`](backend/tests/test_drafts.py)**
  - Added coverage for role separation and untrusted input, Persian/English/Finglish language handling, unsafe and malformed output, absent LLM configuration, timeout, and provider failures.
- **[`backend/tests/test_api.py`](backend/tests/test_api.py)**
  - Added API checks that unconfigured LLM and timeout cases return HTTP 200 with the blocked response shape.

### Frontend changes

- **[`frontend/src/components/AttentionList.tsx`](frontend/src/components/AttentionList.tsx)**
  - Keeps the existing Draft Reply button as the only trigger for generation.
  - Shows draft text in an editable textarea, displays blocked/API/clipboard warnings, and adds an approve action that copies edited text only.
  - Shows a confirmation that text was copied and no message was sent; no send operation was added.
- **[`frontend/src/types.ts`](frontend/src/types.ts)**
  - Restricts draft language to the API's `"fa"` or `"en"` values.
- **[`frontend/src/styles.css`](frontend/src/styles.css)**
  - Added styling for the editable draft area and warning/approval states.
- **[`frontend/src/DraftWorkflow.test.tsx`](frontend/src/DraftWorkflow.test.tsx)**
  - Tests click-only generation, editing, copy-only approval, blocked drafts, and request failures.

### Validation and limitations

- `python -m pytest` in `backend/`: **46 tests passed**, including the existing CLI schema tests.
- `npm test` in `frontend/`: **16 tests passed**.
- `npm run build` in `frontend/`: **passed**.
- Safety checks use a strict system prompt plus conservative local pattern validation; they block known financial/date language, but do not constitute a formal semantic guarantee against every possible paraphrase. Sara still reviews and edits the draft before copying it.

## Task 4 — Message classification review and improvements

### Findings

- Both `data/messages_sample.csv` and `data/eval_messages.csv` have `severity_hint` but no category-label column. The existing sample tests assert a few expected category counts, but there is no representative ground-truth set for measuring classification quality. No accuracy, precision, recall, or F1 score was calculated.
- Confirmed keyword edge cases in the original classifier: `discard` matched the substring `card` and became `payment`; the generic keyword `post` made “Can I post this review?” a `delivery` message; fixed category priority could select `payment` over a more prominent delivery request.
- LLM responses with invalid JSON, an unknown category, or a missing message result could silently become `other`. Provider errors also had no classification-specific keyword fallback.
- The LLM prompt requested `severity`, but classification only consumes `category`; urgency uses the export's `severity_hint`.

### Backend changes

- **[`backend/app/classify.py`](backend/app/classify.py)**
  - Added Unicode NFKC normalization, Persian/Arabic Yeh and Kaf normalization, and ZWNJ whitespace normalization.
  - Replaced raw substring matching with cached, Unicode-aware whole-word/phrase patterns.
  - Removed the overly broad `post` keyword and selects the category with the most distinct keyword matches, retaining a deterministic tie-break order.
  - Added logged keyword-rule fallback for missing LLM classifications and handled provider/response failures without silently labeling every message `other`.
- **[`backend/app/llm.py`](backend/app/llm.py)**
  - Added category descriptions and explicit primary-request guidance; sends subject/body as JSON user data.
  - Validates provider response shape, logs malformed/unknown category results, and leaves invalid per-message results for the keyword fallback.
  - Removed the unused LLM severity output; the classifier now requests and returns only category.
- **[`backend/tests/test_classify.py`](backend/tests/test_classify.py)**
  - Added tests for six categories across Persian, English, and Finglish examples; incidental substring collisions; Persian normalization; overlapping-topic scoring; partial-result fallback; and provider/invalid-output logging.

### Validation and limitations

- `python -m pytest` in `backend/`: **65 tests passed**, including the existing CLI schema tests.
- Classification quality on the full exports remains unmeasured because neither export has category ground truth. A human-reviewed, representative gold set is still needed before reporting quality metrics.

## Remaining work

- Create a human-reviewed category-label set before measuring classification quality.
- Verify CLI compatibility and startup with Docker Compose.
- Generate `predictions.csv`, write `WRITEUP.md`, and prepare `AI_LOGS/`.
