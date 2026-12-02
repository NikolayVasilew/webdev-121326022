# Usage

One row per recorded agent session. Token counts are taken from the supplied Gemini CLI statistics or existing usage entries. Credits are not reported for these sessions.

## Session records

| Date | Tool / model | Input tokens | Output tokens | Credits (if no tokens) | List-price cost (estimate, USD) | Cache reads | Requests |
|---|---|---:|---:|---|---:|---:|---:|
| 2026-11-28 | gemini-3.8-flash | 53591 | 96 | — | $0.02737150 | Not recorded | Not recorded |
| 2026-11-28 | gemini-3.5-flash-lite | 25974 | 49 | — | $0.00791470 | Not recorded | Not recorded |
| 2026-11-29 | Gemini CLI (model truncated) | 26729 | 116 | — | $0.00830870 | 10153 | 3 |
| 2026-11-29 | Gemini CLI (model truncated) | 490568 | 3626 | — | $0.15623540 | 391777 | 22 |
| 2026-11-30 | Gemini CLI (model truncated) | 1299283 | 14468 | — | $0.42595490 | 1109449 | 37 |
| 2026-11-30 | Gemini CLI (model truncated) | 526237 | 5049 | — | $0.17049360 | 447481 | 19 |
| 2026-11-30 | Gemini CLI (model truncated) | 415722 | 780 | — | $0.12666660 | 347125 | 20 |
| 2026-11-30 | Gemini CLI (model truncated) | 200385 | 454 | — | $0.06125050 | 153968 | 12 |
| 2026-11-30 | Gemini CLI (model truncated) | 192815 | 1924 | — | $0.06265450 | 132596 | 6 |
| 2026-11-30 | Gemini CLI (model truncated) | 561961 | 3641 | — | $0.17769080 | 424336 | 21 |
| Date unconfirmed | Gemini CLI (model truncated) | 234540 | 612 | — | $0.07189200 | 182531 | 14 |

## Pricing methodology

Pricing reference recorded in the original document: https://ai.google.dev/gemini-api/docs/pricing (access date recorded by the author: 2026-11-28).

- gemini-3.8-flash: $0.50 per million input tokens and $6.00 per million output tokens.
- gemini-3.5-flash-lite: $0.30 per million input tokens and $2.50 per million output tokens.

These rates are transcribed from the original document, not independently verified. For truncated model names, the second rate is used provisionally. Estimates charge all reported input tokens at the uncached input rate; cache discounts and any other charges are excluded. Formula: (input tokens × input rate + output tokens × output rate) / 1,000,000. These estimates are not actual provider charges. Exact model identifiers, applicable rates, and cache pricing should be confirmed before submission.

## Exercise 3 – Usage summary

- Recorded sessions: 5.
- Primary model requests: 94; additional utility model requests: 16 (zero reported tokens); total requests: 110.
- Input tokens: 2,634,442.
- Cache reads: 2,190,619.
- Output tokens: 22,675.
- Final review session: 6 requests, 192,815 input tokens, 132,596 cache reads, 1,924 output tokens; 8/8 successful tool calls and 210 passing automated tests.

The final review session appeared twice in the original table and is counted once here. The wrapped first session statistics were reconstructed from the supplied session row and summary.

## Exercise 4 – Deployment and readiness

- Recorded Gemini CLI sessions: 2.
- Main model requests: 33; utility summary requests: 2; total: 35.
- Input tokens: 796,501.
- Cache reads: 606,867.
- Output tokens: 4,253.
- Estimated list-price cost without cache discounts: $0.24958280.

After Gemini API quota limitations, remaining implementation, testing, documentation and accessibility work continued manually with ChatGPT assistance. Token usage and costs for those conversations are unavailable and have not been fabricated.

Final structural verification: 34/34 checks passed; UI checklist: 17/17 checked; existing production health endpoint: HTTP 200. Final CI and deployment of the latest local changes remain pending.

## Data quality notes

The first two session input counts were interpreted as integer token counts (53,591 and 25,974), rather than decimal fractions. The second Exercise 4 session date was not supplied. Model names truncated in the CLI output are not expanded into unverified identifiers. Original inconsistent cost estimates were replaced by consistently calculated provisional estimates. No cache discount is claimed.
