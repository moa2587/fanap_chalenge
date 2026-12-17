# Bazarcheh Support Dashboard — Engineering Write-up

## Problem and assumptions

The goal is actionable support triage, not just a message summary. I treated the support export's `severity_hint` as authoritative: an unanswered, nonduplicate high-severity message becomes urgent once it has waited at least two business hours. Calculations use Saturday–Wednesday, 09:00–17:00 Tehran time and the listed 1405 holidays. Resends are messages from the same customer with the same normalized body.

The backend accepts ISO and Jalali timestamps; the Persian RTL dashboard shows the attention queue and updates business-time countdowns locally from the loaded analysis. Draft generation is on demand. Sara can edit and approve a draft, but approval only copies it; sending is out of scope.

## Findings and engineering decisions

Focused examples exposed keyword-classifier false matches: `discard` matched `card` and became `payment`, while “Can I post this review?” matched `delivery`. Code inspection also found draft prefetch during analysis and LLM classification responses that could be silently treated as `other`. The classifier now normalizes Persian text, matches bounded words and phrases, scores distinct matches, and falls back to keyword rules when LLM results are unusable. Draft prefetch was removed to honor the explicit-click requirement and conserve quota; customer text is sent separately from system instructions as untrusted input.

No concrete AI-generated suggestion is documented as misleading in the project history. The verified problems above were traced to existing code, so I do not attribute them to an AI tool.

## Limits and validation

The exports have no ground-truth category labels. Classification quality is therefore unverified: Accuracy, Precision, Recall, and F1 cannot be calculated, and I cannot claim the LLM is “good enough.” The submitted `predictions.csv` was generated with the LLM disabled, using the existing keyword classifier. Keyword rules can miss paraphrases or mishandle ambiguous, mixed-intent messages.

Reply safety uses separated prompts, language checks, and conservative pattern checks for financial promises and dates. These checks block known unsafe forms but cannot guarantee detection of every semantic paraphrase; Sara must review the editable draft.

Validation included 65 backend tests, 16 frontend tests, a passing frontend production build, and a Docker Compose build/start with a healthy backend. The predictions file was checked against all 332 valid input message IDs and the required CSV schema.
