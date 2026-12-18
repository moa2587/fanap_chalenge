# Bazarcheh Support Dashboard — Write-up

## Problem and assumptions

The dashboard prioritizes unanswered high-severity messages, summarizes categories, and counts exact customer resends once. I treated `severity_hint` as authoritative, timestamps as UTC, and duplicates as the same customer's normalized identical body. Business time is Tehran time, Saturday–Wednesday, 09:00–17:00, excluding the listed holidays.

## Findings and fixes

I traced messages from CSV ingestion through analysis, API/CLI output, and React state. I restored the removed optional UTC reference-time control and changed Draft Reply loading to be per message. The selected message's ID and text are sent directly to `/api/draft`; the backend does not search an in-memory collection, and a non-empty body works with an empty subject.

The screenshot's connection warning was confirmed by backend `ConnectError` logs and an authorized synthetic request. Provider settings, including an API-key value, were loaded, but TLS failed before authentication or a model response. The key is **neither confirmed valid nor confirmed invalid**. Earlier AI troubleshooting considered the ID, subject, or key invalid; runtime evidence did not support those causes. I did not switch providers or bypass TLS. Provider errors now have safe, distinct diagnostics.

## Scope, AI limits, and reply safety

Drafts remain on-demand; approval copies text and does not send it. Automatic drafting/sending and live provider inference were not included or verified. Customer text is untrusted; the prompt requires Persian/English JSON and forbids financial promises, amounts, and dates. Backend checks reject malformed, empty, unsafe, or wrong-language output and fail closed with an empty blocked draft. These behaviors use mocked-provider tests.

Without a reachable model, classification uses keyword rules. The 332 parsed evaluation rows match `predictions.csv`, but the export has no labels to measure accuracy. This proves output consistency, not semantic quality; I cannot claim production-grade classification. The suggested alternate provider was also unverified, so no change was made.

## Verification

- Backend: **67 tests passed** with provider calls disabled.
- Frontend: **19 tests passed**; TypeScript/Vite production build succeeded.
- Offline CLI at the export time (`2026-04-15T07:00:00Z`) produced 332 rows; every prediction category and urgency matched. One blank CSV record without a message ID is ignored.
- Running app: frontend HTTP 200; backend health `ok`.
- Live AvalAI draft generation: **not verified**. A synthetic request failed before a provider response; no real customer message was used.
