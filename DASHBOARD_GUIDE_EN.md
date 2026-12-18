# Bazarcheh Support Dashboard: Technical and Learning Guide

This guide explains the problem the support dashboard addresses, how it processes messages, how it determines business-time urgency and duplicate messages, and how its interface behaves. The goal is to help a reader follow one message from the uploaded CSV through analysis and into the dashboard.

> **Scope:** This guide covers dashboard analysis and on-demand Draft Reply. Automated tests use mocked model responses; separately, a user-provided screenshot from the running app on 2026-12-19 shows a generated draft displayed for editing. This verifies one live UI roundtrip, not uninterrupted provider availability.

## 1. The problem and its main requirements

The support user uploads an export and expects to:

1. See the number of unique messages and their categories.
2. See important unanswered messages in one list, including messages whose response deadline has not yet been breached.
3. Treat a message as overdue and urgent only when it is high-severity, still unanswered, and at least two **business hours** have elapsed.
4. Exclude nights, Thursdays, Fridays, and official holidays from the SLA calculation.
5. Count a customer's resend of the same text only once as a unique message.
6. Keep the page in sync with the browser's current time without re-uploading the CSV.
7. Present a Persian, right-to-left interface while keeping customer messages readable in their own writing direction.

The README also defines API, CLI, and QA contracts. Start the app from the repository root with `docker compose up` and open `http://localhost:5173`. `docker compose up --build` forces image rebuilds. The public source repository is [github.com/moa2587/fanap_chalenge](https://github.com/moa2587/fanap_chalenge).

## 2. End-to-end message processing

The simplified processing flow is:

```text
CSV
  └─ load_messages: validate columns and parse timestamps
      └─ enrich:
          ├─ extract order reference
          ├─ detect duplicate messages
          ├─ classify each unique message
          └─ calculate urgency
              └─ API/CLI report
                  └─ dashboard list and table
```

Relevant files:

- CSV loading: [`backend/app/ingest.py`](./backend/app/ingest.py)
- Analysis pipeline and report construction: [`backend/app/analysis.py`](./backend/app/analysis.py)
- Analysis API: [`backend/app/api.py`](./backend/app/api.py)
- Browser-side business-time calculations: [`frontend/src/businessTime.ts`](./frontend/src/businessTime.ts)

Each input message must provide an ID, customer, channel, received time, answered time, subject, body, order reference, and severity hint. Valid timestamps are converted to UTC; local Jalali timestamps are also supported by the input parser. The analysis then operates on this normalized data.

## 3. Message categories

The supported categories are:

| Technical value | Dashboard label |
|---|---|
| `delivery` | Delivery |
| `payment` | Payment |
| `refund` | Refund |
| `product_quality` | Product quality |
| `account` | Account |
| `other` | Other |

Persian labels and number formatting are defined in [`frontend/src/format.ts`](./frontend/src/format.ts).

### Dashboard upload classification

The dashboard's `/api/analyze` endpoint deliberately uses the keyword classifier so CSV uploads do not wait on an external provider. This keeps upload latency independent of provider availability; it also means multi-topic intent may not always be inferred correctly.

### Keyword classification and CLI

The CLI uses the configured LLM for classification when `LLM_BASE_URL` is set; otherwise, and if an LLM request fails, it uses keyword rules. Before matching, text is normalized, including some Arabic/Persian character forms and the zero-width non-joiner. The implementation compares the number of distinct keyword matches per category:

```python
highest_score = max(scores.values(), default=0)
if highest_score == 0:
    return "other"

return next(
    category
    for category in CATEGORY_ORDER
    if scores[category] == highest_score
)
```

This means that if no keyword is found, the result is `other`; if categories tie, the fixed `CATEGORY_ORDER` determines the winner. Therefore, the fallback cannot always infer intent. A creative paraphrase or a message whose main request is apparent only from the relationship between sentences may exceed simple keyword matching. The implementation is in [`backend/app/classify.py`](./backend/app/classify.py), and the model prompt is in [`backend/app/llm.py`](./backend/app/llm.py).

**Review conclusion:** All required categories are supported. The CLI's model prompt asks for the primary request, while dashboard upload uses keyword scores and a fixed tie-breaker. Tests and matching prediction output show implementation consistency, but do not prove semantic accuracy on unlabeled evaluation data.

## 4. Duplicate detection and unique-message counting

Two messages are grouped together only when they have the same customer ID and the same normalized body. Body normalization:

1. Applies Unicode NFC normalization.
2. Replaces runs of whitespace, tabs, or line breaks with a single space.
3. Trims leading and trailing whitespace.
4. Lowercases text so English letter casing does not affect a match.

Example:

```python
normalize_body("  Hello   THERE\n friend ")
# "hello there friend"
```

The earliest received message in each group is canonical. If received timestamps tie, file order decides. Later messages point to the canonical message ID in `duplicate_of`.

### What does “nearly identical” mean here?

Differences such as extra whitespace, line breaks, English letter casing, and equivalent Unicode forms are normalized. This is **not semantic or fuzzy matching**: spelling mistakes, different punctuation, extra words, or a paraphrase will not necessarily be recognized as duplicates. Matching is limited to messages with the same `customer_id`.

During analysis:

- Only the canonical message in each group contributes to the unique-message total and category counts.
- Classification and urgency are calculated for the canonical message.
- The detailed output still contains one row per input message; duplicate rows identify their canonical message through `duplicate_of`.
- Duplicate messages do not appear in the needs-attention list.

Implementation: [`backend/app/dedup.py`](./backend/app/dedup.py). Its use in reporting is in [`backend/app/analysis.py`](./backend/app/analysis.py).

## 5. Order references containing Persian or Arabic digits

Order references of the form `BZ-48219` are read from the `order_ref` column. If that field does not contain a valid reference, the message body is searched as well. Persian and Arabic digits are translated to Latin digits before matching:

```python
_DIGIT_TRANSLATION = str.maketrans(
    "۰۱۲۳۴۵۶۷۸۹" + "٠١٢٣٤٥٦٧٨٩",
    "0123456789" * 2,
)
```

For example, `BZ-۴۸۲۱۹` and `BZ-٤٨٢١٩` are normalized to `BZ-48219` and reported in `order_ref`. The original customer message is not modified. This logic extracts the reference; it does not connect to or look up an order in an order-management system.

Implementation: [`backend/app/orders.py`](./backend/app/orders.py). Its place in the analysis flow is in [`backend/app/analysis.py`](./backend/app/analysis.py).

## 6. Business calendar and response deadline

The calendar is defined in [`backend/app/sla.py`](./backend/app/sla.py):

- Time zone: Tehran, represented by a fixed `UTC+03:30` offset (210 minutes).
- Business hours: 09:00–17:00.
- Business days: Saturday through Wednesday.
- Thursday and Friday: weekly days off.
- Holidays: 26 Gregorian dates corresponding to the listed 1405 holidays in the README.
- Default SLA: two business hours, read from `URGENT_SLA_BUSINESS_HOURS`; the API sends the SLA and calendar configuration to the frontend.

Python's `weekday()` numbers Monday as `0`, so this set represents Saturday through Wednesday:

```python
BUSINESS_WEEKDAYS = frozenset({0, 1, 2, 5, 6})
```

Instead of simply subtracting two timestamps, `business_hours_between` sums the overlap between the interval and business hours on each day. Nighttime, Thursdays, Fridays, and official holidays therefore contribute no business time.

### Example calculation

Suppose a message arrives at 16:00 Tehran time on Wednesday and is checked at 10:00 on Saturday:

- Wednesday, 16:00–17:00: one business hour.
- Thursday and Friday: zero business hours.
- Saturday, 09:00–10:00: one business hour.
- Total: two business hours. If the message is high-severity and unanswered, it becomes urgent at exactly this point.

The urgency function applies these conditions:

```python
if severity_hint != "high":
    return False
if answered_at is not None and not pd.isna(answered_at) and answered_at <= now:
    return False
return business_hours_between(received_at, now) >= sla_hours
```

Therefore:

- Only `severity_hint == "high"` can be urgent.
- If an answer has been recorded by `now`, the message is no longer urgent—even if the answer was late.
- The threshold is inclusive: exactly two business hours is urgent.
- A message with an answer timestamp in the future is still unanswered at the current reference time.

This logic is in [`backend/app/urgency.py`](./backend/app/urgency.py). The CLI/API use `now` as the analysis reference time; the CLI accepts it through `--now`.

## 7. The needs-attention list versus the urgent count

The needs-attention list is intentionally broader than the urgent count. It first selects messages that:

1. Have high severity.
2. Have not been answered by the current time.
3. Are not duplicates.

It then calculates elapsed business minutes for each message:

```text
business minutes remaining = SLA (120 minutes) − elapsed business minutes
```

- Positive result: time remains before the deadline.
- Zero or negative result: the deadline has been reached or passed; the message is urgent.
- Ordering: the most overdue item first, followed by the items closest to breaching the deadline.

This means a high-severity message can appear in the list before it becomes overdue, so the support team can see approaching risks. The “urgent and overdue” counter counts only the subset of that list for which at least two business hours have elapsed.

Frontend calculation: [`frontend/src/businessTime.ts`](./frontend/src/businessTime.ts). Rendering: [`frontend/src/components/AttentionList.tsx`](./frontend/src/components/AttentionList.tsx). `SummaryTiles` receives and displays the urgent count.

## 8. “Now” on the page

The interface reads the current time from the browser's system clock:

```tsx
const [now, setNow] = useState(() => new Date());

useEffect(() => {
  const updateTime = () => setNow(new Date());
  const intervalId = window.setInterval(updateTime, 60_000);
  document.addEventListener('visibilitychange', updateTime);
  return () => {
    window.clearInterval(intervalId);
    document.removeEventListener('visibilitychange', updateTime);
  };
}, []);
```

The analysis result and calendar from the API are kept in state, and the needs-attention calculation runs again when `now` changes. As a result:

- Remaining time, urgency status, and the counter update at least once per minute.
- The minute-by-minute refresh does not re-upload the file or send another analysis request.
- When the user returns to the page, `visibilitychange` refreshes the current time.
- This is not a continuous, second-by-second update. A browser may throttle timers in a background tab until the user returns.
- If the user's device clock is wrong, the browser's “now” will also be wrong.

An optional UTC reference-time field is also available for historical analysis and QA. If selected, that fixed reference time is used for the analysis request and attention countdown; otherwise the browser's current time is used and refreshed live.

Implementation: [`frontend/src/App.tsx`](./frontend/src/App.tsx). The test in [`frontend/src/App.test.tsx`](./frontend/src/App.test.tsx) checks that the countdown advances without another API request.

## 9. Persian, right-to-left layout, and visual cleanup

The HTML document already specifies Persian and right-to-left direction:

```html
<html lang="fa" dir="rtl">
```

Category and channel labels, dates, and numbers are formatted in Persian. Content that needs to keep its own direction uses `dir="auto"` or `dir="ltr"` on the relevant element, so English customer messages and IDs remain readable in the RTL page.

The visual refinements are in [`frontend/src/styles.css`](./frontend/src/styles.css). Other related workflow changes restored the optional UTC analysis-time picker and made Draft Reply loading state specific to each message. The CSS refinements include:

- A calmer background and a consistent accent color.
- Consistent spacing, borders, and shadows for cards.
- Clearer emphasis for summary tiles and attention items.
- A more readable table with horizontal scrolling on narrow screens.
- Responsive layout for mobile.
- Visible focus states for controls and respect for the system's reduced-motion preference.

These changes affect appearance only; they do not alter classification, SLA calculations, CSV input, or data ordering.

## 10. Draft reply behavior and current provider status

Drafts are requested only after Sara clicks **Draft reply** for a message in the needs-attention list. The frontend sends that selected message's `message_id`, `customer_id`, `subject`, and `body` to `/api/draft`; the backend drafts from the supplied text and does not search for an earlier in-memory message record. An empty subject is acceptable when the body is present.

When a draft is generated, it is shown in an editable text area. Approval copies the edited text; it does not send a message. The backend treats customer text as untrusted input, asks for a reply in Persian or English, rejects replies with financial promises, amounts, or dates, and returns an empty blocked result if the response is invalid, unsafe, or unavailable. Draft generation is never automatic.

Earlier requests showed `ConnectError` before provider authentication; this explained the previous “Could not connect” warning and did not establish a problem with the message ID or empty subject. The latest user-provided screenshot shows a Persian draft returned in the dashboard's editable text area. Recent `/api/draft` requests also returned HTTP 200. This is evidence that live draft generation succeeded for the observed session; it does not guarantee every future request will succeed.

The dashboard CSV upload and its keyword classification do not call the LLM, even when provider settings are present. This prevents provider latency from blocking uploads. On-demand draft requests use the configured provider; the CLI may also use LLM classification when configured.

## 11. Limitations and claims to avoid

1. **Dashboard keyword classification is not full semantic understanding.** Keyword scores and a fixed tie-breaker may choose the wrong primary request in some multi-topic messages. The CLI can use an LLM when configured.
2. **Duplicate detection is not fuzzy.** Semantic similarity, spelling mistakes, and paraphrases are not detected; matching is based on normalized body text and customer ID.
3. **Urgency relies on the input `severity_hint`.** This logic does not infer danger from the message itself; it assumes that the source support system supplies a trustworthy severity hint.
4. **The dashboard does not guarantee a response.** It calculates time and prioritizes messages, but it does not send a reply or ensure that an agent responds before the deadline.
5. **Unit tests are not a full evaluation of real-world data.** The tests cover examples for business hours, holidays, the threshold, duplicates, order references, classification, and display. Measuring actual classification quality requires a labeled sample and error analysis.
6. **Provider availability is external.** A live draft was displayed in the observed session, but this single successful roundtrip does not guarantee continuous connectivity.

## 12. Verification performed

### Backend

```powershell
docker compose run --rm -e LLM_BASE_URL= -e LLM_API_KEY= -e LLM_MODEL= backend pytest -q
```

Result: **68 tests passed** with provider calls disabled. A regression test confirms dashboard uploads do not call the LLM even when a base URL is configured. Draft-provider behavior is covered with mocks; no API key or real customer message was sent during the test run.

### Frontend

```powershell
cd frontend
npm.cmd test
npm.cmd run build
```

Result: **19 tests passed**, and the TypeScript/Vite production build completed successfully. The tests include browser business-time calculations, live countdown without another API request, RTL component rendering, selected-message draft requests, UTC reference-time selection, and independent draft-button loading.

The CLI was also run offline on `eval_messages.csv` using its export time (`2026-04-15T07:00:00Z`). It emitted 332 message rows; `predictions.csv` has 332 rows and matched the CLI's category and urgency values for every parsed message. One blank CSV record has no `message_id` and is ignored by the input parser. The running app returned HTTP 200 for the frontend and `ok` for backend health; dashboard upload with AvalAI configured also returned HTTP 200 for all 332 messages. Separately, a user-provided running-app screenshot shows a generated editable draft. Tests use mock responses and are not themselves live-provider tests.

> `npm.cmd` was used in Windows PowerShell to avoid the execution-policy restriction on `npm.ps1`.

## 13. Main files for further reading

- Project requirements and contracts: [`README.md`](./README.md)
- Analysis pipeline shared by API and CLI: [`backend/app/analysis.py`](./backend/app/analysis.py)
- Business calendar: [`backend/app/sla.py`](./backend/app/sla.py)
- Urgency rule: [`backend/app/urgency.py`](./backend/app/urgency.py)
- Duplicate detection: [`backend/app/dedup.py`](./backend/app/dedup.py)
- Order-reference extraction: [`backend/app/orders.py`](./backend/app/orders.py)
- Classification: [`backend/app/classify.py`](./backend/app/classify.py)
- Browser-side time and attention selection: [`frontend/src/businessTime.ts`](./frontend/src/businessTime.ts)
- Clock updates and page composition: [`frontend/src/App.tsx`](./frontend/src/App.tsx)
- Final styling: [`frontend/src/styles.css`](./frontend/src/styles.css)
- Draft generation and safety validation: [`backend/app/drafts.py`](./backend/app/drafts.py)
- Draft UI and per-message request state: [`frontend/src/components/AttentionList.tsx`](./frontend/src/components/AttentionList.tsx)
- Challenge handoff: [`WRITEUP.md`](./WRITEUP.md) and [`AI_LOGS/`](./AI_LOGS/README.md)
