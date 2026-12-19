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

- Upload a PDF, DOCX or TXT file, or paste text. Text is extracted with `pdf-parse` / `mammoth`
  (`lib/extract-text.ts`).
- **Retrieval (code complete, corpus not yet ingested).** A Python service
  (`services/retrieval`) chunks law texts by legal structure and serves hybrid search:
  - Chunking follows the law's own structure: part → section (`§ 52`, `Article 6`) →
    paragraph. Every chunk keeps its section number, heading and part/chapter path.
  - Ranking fuses vector similarity (local multilingual embeddings via fastembed,
    `paraphrase-multilingual-MiniLM-L12-v2`, no API cost) with Postgres full-text search
    (accent-insensitive), using reciprocal rank fusion.
  - Results below a similarity threshold are dropped, so `POST /search` can answer
    `found: false` instead of returning something irrelevant.
  - `GET /sections/{source}/{section}` returns a whole section.
- **Cited analysis.** The API route searches the law for each passage of the document, gives
  the model the retrieved sections with ids (`C1`, `C2`…), and asks for structured output
  (AI SDK `generateObject` + Zod). Any risk that does not cite a retrieved section is
  dropped in code, not just by prompt. If nothing relevant is found, no risks are reported
  and the UI says so.
- The UI shows citation chips on each finding and a citations panel linking to the official
  text. All document text and model output is HTML-escaped (`lib/highlight.ts`).

### How retrieval is tested

- Unit tests cover the chunker (Czech and EU layouts), BM25, RRF and the in-memory index,
  the API, and the licence gate in ingestion. They use **synthetic** fixture texts, not
  real law.
- The same hybrid SQL that runs in production is tested against a real Postgres + pgvector
  database in CI.

## Limitations

These are true of the current code:

- **The law corpus is not ingested yet.** The Czech Labour Code and GDPR are listed in
  `data/sources.yaml`, but their licences are still being confirmed and the texts have not
  been downloaded, so `/search` has nothing real to search. Ingestion refuses any source
  whose licence is not marked verified.
- **No evals.** Retrieval and answer quality have not been measured. The similarity
  threshold (0.35) is a hand-picked starting value to be tuned in Phase 4. There are no
  accuracy numbers.
- **No agent, no MCP.** One retrieval step and one LLM call; the agent loop is Phase 2.
- **Only the first 8 passages (~800 characters each) of a document are used as search
  queries.** Long documents are still sent whole to the model.
- **Upload hardening is missing:** `MAX_FILE_SIZE_MB` is not enforced yet, there is no
  MIME / magic-byte check, page limit, parsing timeout or rate limiting.
- **Prompt-injection defence is prompt-level only** (document wrapped and marked as
  untrusted; unsupported findings dropped in code). It is not yet measured.
- **No auth and no deployment.** The Supabase schema (with Row Level Security and
  `organization_id` on tenant data) exists as a migration but is not deployed.

## Tech stack

- Next.js 15, React 19, Tailwind CSS 4, Framer Motion
- Vercel AI SDK (`generateObject`) with OpenAI, Zod, `pdf-parse`, `mammoth`
- Python 3.12, FastAPI, fastembed, psycopg, Postgres + pgvector (Supabase in production)
- Tests: Vitest (TypeScript), pytest (Python)
- CI: GitHub Actions — ESLint, `tsc --noEmit`, Vitest, `next build`, ruff and pytest

## Project structure

```text
legisflow/
├─ app/                    Next.js App Router (UI + /api/analyze)
├─ components/
├─ lib/                    extract-text, highlight, retrieval client, analysis helpers
├─ tests/                  Vitest unit tests
├─ services/retrieval/     Python retrieval service (chunker, ranking, FastAPI)
├─ supabase/migrations/    Postgres schema (pgvector, full-text, RLS)
├─ data/                   sources.yaml (corpus + licences), sample questions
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
# retrieval service (needs DATABASE_URL with the migration applied):
cd services/retrieval && pip install -e . && uvicorn retrieval.api:app
```

Checks (the same ones CI runs):

```bash
npm run lint && npm run typecheck && npm test && npm run build
cd services/retrieval && pip install -e '.[dev]' && ruff check . && pytest -q
```

## Roadmap

| Phase | Scope | Status |
|---|---|---|
| 0 | Tests, CI, security policy, honest README | Done |
| 1 | Law corpus (Czech Labour Code, GDPR) with legal-structure chunking, hybrid search (pgvector + full-text), cited answers | In progress: code done, corpus ingestion pending |
| 2 | Bounded agent loop with `search_law`, `get_section`, `check_clause`, `summarize_risks` | Planned |
| 3 | Python MCP server exposing read-only law search | Planned |
| 4 | Golden eval set and metrics (recall@k, citation accuracy, faithfulness, refusal, injection resistance) gating CI | Planned |
| 5 | Upload and API hardening, GDPR, two-pane review UI, deployment | Planned |

## Security

See [SECURITY.md](SECURITY.md).
