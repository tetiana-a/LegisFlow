# Security policy

## Reporting a vulnerability

Please do not open a public issue for security problems. Use GitHub's
[private vulnerability reporting](https://github.com/tetiana-a/LegisFlow/security/advisories/new)
for this repository. You can expect a first reply within 7 days.

## Scope and current state

LegisFlow is a portfolio project under active development. It is not yet hardened for
production use. What is and is not in place today:

| Control | Status |
|---|---|
| Secrets only in environment variables, `.env.example` holds placeholders | In place |
| HTML escaping of document text and model output before highlighting | In place, unit-tested |
| Uploaded documents processed in memory, not written to disk or a database | In place |
| CI: lint, typecheck, unit tests on every PR | In place |
| Upload size, MIME and magic-byte checks, page limit, time-limited parsing | Planned (Phase 5) |
| Rate limiting, CSP and security headers | Planned (Phase 5) |
| Prompt-injection defences (document text treated strictly as data) and eval coverage | Planned (Phases 2 and 4) |
| Supabase Row Level Security on every table | Planned (Phase 1 onwards) |
| `npm audit` / `pip-audit` gating in CI | Planned (Phase 5) |

## Handling of documents

Uploaded text is sent to the configured LLM provider (OpenAI by default) for analysis.
Do not upload documents you are not allowed to share with that provider.
