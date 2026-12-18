# Bazarcheh Support Dashboard — Write-up

**Public repository:** [github.com/moa2587/fanap_chalenge](https://github.com/moa2587/fanap_chalenge)

1. **Business problem:** Give support reliable category counts and prioritize high-severity unanswered messages against the two-business-hour SLA.
2. **Assumptions:** `severity_hint` is trustworthy, timestamps are UTC, and duplicates are the same customer's normalized identical body. Business hours and holidays follow the README's Tehran calendar.
3. **Original issues and discovery:** Comparing UI/history with requirements exposed a missing UTC analysis-time control; it was restored and tested. Concurrent-click reproduction found a shared draft-loading state; it is now per message. API tracing showed drafts use the supplied ID/body (empty subject is allowed), not a message lookup. Nginx's 120-second timeout plus the sequential LLM call path exposed upload delays. Dashboard analysis now uses local keyword classification; on-demand drafts still use the configured provider.
4. **Not built:** Replies are not sent automatically; drafts remain manual. No TLS bypass was introduced.
5. **Where AI misled us:** Early hypotheses blamed the message ID, subject, or API key; runtime logs instead showed earlier network/TLS failures before authentication. The later user-provided screenshot shows a generated draft, so those failures are not the current observed status.
6. **Classification evidence:** Tests cover classification behavior; offline CLI results match all 332 parsed rows in `predictions.csv`. The export is unlabeled, so this is consistency—not accuracy—evidence. Measuring quality requires labeled data.
7. **Reply safety:** Customer text is untrusted. Prompts request Persian/English and forbid financial promises, amounts, and dates. Backend validation fails closed on malformed, empty, unsafe, or wrong-language drafts. Drafts are editable; approval copies text without sending. Safety tests use mocked responses.

**Verification:** 68 backend tests passed with provider calls disabled; 19 frontend tests passed; the production build succeeded. At `2026-04-15T07:00:00Z`, CLI output matched every prediction category and urgency value for 332 parsed messages; one blank CSV row has no ID and is ignored. With AvalAI configured, dashboard upload returned HTTP 200 for all 332 messages. A user-provided running-app screenshot on 2026-12-19 shows a generated editable draft, confirming one successful live UI roundtrip; this does not establish uninterrupted provider availability.
