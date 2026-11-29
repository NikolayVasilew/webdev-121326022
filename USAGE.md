# Usage

One row per agent session. In Gemini CLI, type `/stats` before you quit and copy the input and output tokens. Copilot shows credits instead of tokens: write those in the credits column. The free tier charges nothing, so record what the session **would cost at the provider's published list price**, and note once below the table which price list you used. Leave the cost empty for rows that only show credits.

| Date | Tool | Input tokens | Output tokens | Credits (if no tokens) | List-price cost |

| 2026-11-28 | Gemini CLI (gemini-3.8-flash) | 53.591 | 96 | | $0.00060280 |
| 2026-11-28 | Gemini CLI (gemini-3.5-flash-lite) | 25.974 | 49 | | $0.00013029 |

Pricing source: https://ai.google.dev/gemini-api/docs/pricing (Standard paid-tier rates, accessed 2026-11-28).

- gemini-3.8-flash: $0.50/1M input tokens, $6.00/1M output tokens.
- gemini-3.5-flash-lite: $0.30/1M input tokens, $2.50/1M output tokens.

Total estimated list-price cost: $0.00073309.

 Model            Reqs  Input    Cache   Output  │
│                         Tokens   Reads   Tokens  │
│  ──────────────────────────────────────────────  │
│  gemini-3.5-flas…    3  26,729  10,153      116  │
│    ↳ main            2  26,418  10,153      109  │
│    ↳ utility_sum…    1     311       0        7

Model            Reqs  Input    Cache   Output  │
│                         Tokens   Reads   Tokens  │
│  ──────────────────────────────────────────────  │
│  gemini-3.5-flas…   22 490,568 391,777    3,626  │
│    ↳ main           21 490,181 391,777    3,613  │
│    ↳ utility_sum…    1     387       0       13

| 2026-11-29 | Gemini CLI (gemini-3.5-flash-lite) | 26.729 | 116 | — | $0.000298 |
| 2026-11-29 | Gemini CLI (gemini-3.5-flash-lite) | 490.568 | 3.626 | — | $0.000156 |

Total estimated list-price cost: $0.000454

Model          Reqs Input   Cache  Output  │
│                      Tokens  Reads  Tokens  │
│  ─────────────────────────────────────────  │
│  gemini-3.5-fl…   371,299,21,109,4  14,468  │
│                     83     49               │
│    ↳ main         371,299,21,109,4  14,468  │
│                     83     49               │
╰─────────────────────────────────────────────╯

 Model            Reqs   Input    Cache   Output  │
│                          Tokens   Reads   Tokens  │
│  ───────────────────────────────────────────────  │
│  gemini-3.5-flas…   19  526,237 447,481    5,049  │
│    ↳ main           18  525,502 447,481    5,040  │
│    ↳ utility_sum…    1      735       0        9  │
╰───────────────────────────────────────────────────

                                                 │
│  Model            Reqs   Input    Cache   Output  │
│                          Tokens   Reads   Tokens  │
│  ───────────────────────────────────────────────  │
│  gemini-3.5-flas…   20  415,722 347,125      780  │
│    ↳ main           19  414,899 347,125      767  │
│    ↳ utility_sum…    1      823       0       13  │
╰───────────────────────────────────────────────────

Model          Reqs Input    Cache Output   │
│                      Tokens   Reads Tokens   │
│  ──────────────────────────────────────────  │
│  gemini-3.5-fla…  12200,385 153,968    454   │
│    ↳ main         11199,768 153,968    443   │
│    ↳ utility_su…   1    617       0     11   │
│  gemini-3-flash…  16      0       0      0   │
│    ↳ utility_to…  16      0       0      0   │
╰──────────────────────────────────────────────╯
