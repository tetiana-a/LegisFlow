# LegisFlow — AI contract risk review (work in progress)

LegisFlow reads a contract or HR document (PDF, DOCX or TXT), asks an LLM to find risky
clauses, and shows them highlighted in the document with a severity, an explanation and a
suggested fix. The UI is available in English, Czech and Ukrainian.

> **Not legal advice.** LegisFlow highlights possible risks for review by a qualified
> person. It does not give legal advice and its output can be wrong or incomplete.

LegisFlow 2.0 is being rebuilt in phases into an evaluated RAG + agent + MCP assistant.
This README only describes what exists in the code today; anything else is marked
**Planned**.

## What works today

- Upload a PDF, DOCX or TXT file, or paste text.
- The API route (`app/api/analyze/route.ts`) extracts text with `pdf-parse` / `mammoth`
  and sends the whole document to OpenAI in **one chat-completion call**, asking for JSON.
- The model's JSON is parsed; if parsing fails, the raw reply is shown as the summary.
- Risky clauses are highlighted in the document view. All document text and model output
  is HTML-escaped first (`lib/highlight.ts`, unit-tested).

## Limitations

These are true of the current code and are what the next phases address:

- **No retrieval.** There is no vector search or law corpus. `lib/knowledge.ts` holds six
  hand-written compliance notes that the API route does **not** use. Law references in the
  output come from the model's own knowledge and are not verified.
- **No citations.** Findings are not linked to a specific section of a law.
- **No agent, no tool calling, no MCP.** It is a single prompt and a single LLM call.
- **No evals.** Answer quality has not been measured. There are no accuracy numbers.
- **No chunking.** Long documents are sent whole and can exceed the model's context.
- **JSON is requested in the prompt, not enforced by a schema**, so malformed replies are
  possible.
- **Upload hardening is missing:** `MAX_FILE_SIZE_MB` is not enforced yet, there is no
  MIME / magic-byte check, page limit, parsing timeout or rate limiting.
- **No prompt-injection defence.** Instructions hidden inside an uploaded document could
  influence the analysis.
- **No auth, no storage, no deployment** described here is live.

## Tech stack

- Next.js 15, React 19, Tailwind CSS 4, Framer Motion
- `openai` Node SDK (chat completions), `pdf-parse`, `mammoth`
- Tests: Vitest (TypeScript), pytest (Python)
- CI: GitHub Actions — ESLint, `tsc --noEmit`, Vitest, `next build`, ruff and pytest

## Project structure

```text
legisflow/
├─ app/                    Next.js App Router (UI + /api/analyze)
├─ components/
├─ lib/                    extract-text, highlight, knowledge (unused), types
├─ tests/                  Vitest unit tests
├─ services/retrieval/     Python retrieval service (skeleton; Phase 1)
├─ .github/workflows/ci.yml
├─ SECURITY.md
└─ .env.example
```

The Next.js app stays at the repository root rather than moving to `/app`, because `app/`
is already the Next.js App Router folder. Python services live under `services/`.

## Local setup

```bash
npm ci
cp .env.example .env.local        # then put your OpenAI key in .env.local
npm run dev                       # http://localhost:3000
```

Checks (the same ones CI runs):

```bash
npm run lint && npm run typecheck && npm test && npm run build
cd services/retrieval && pip install -e '.[dev]' && ruff check . && pytest -q
```

## Roadmap

| Phase | Scope | Status |
|---|---|---|
| 0 | Tests, CI, security policy, honest README | In progress |
| 1 | Law corpus (Czech Labour Code, GDPR) with legal-structure chunking, hybrid search (pgvector + full-text), cited answers | Planned |
| 2 | Bounded agent loop with `search_law`, `get_section`, `check_clause`, `summarize_risks` | Planned |
| 3 | Python MCP server exposing read-only law search | Planned |
| 4 | Golden eval set and metrics (recall@k, citation accuracy, faithfulness, refusal, injection resistance) gating CI | Planned |
| 5 | Upload and API hardening, GDPR, two-pane review UI, deployment | Planned |

## Security

See [SECURITY.md](SECURITY.md).
