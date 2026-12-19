# LegisFlow — AI contract risk review (work in progress)

**[Live demo](https://legisflow-ai.vercel.app)** · **[Project page with screenshots and results](https://tetianakotolup.com/14.html)** · Author: [Tetiana Kotolup](https://tetianakotolup.com/)

LegisFlow reads a contract or HR document (PDF, DOCX or TXT), asks an LLM to find risky
clauses, and shows them highlighted in the document with a severity, an explanation and a
suggested fix. The UI and the answers are available in English, Ukrainian, Russian, German and
Czech.

> **Not legal advice.** LegisFlow highlights possible risks for review by a qualified
> person. It does not give legal advice and its output can be wrong or incomplete.

LegisFlow 2.0 is being rebuilt in phases into an evaluated RAG + agent + MCP assistant.
This README only describes what exists in the code today; anything else is marked
**Planned**.

## What works today

- Upload a PDF, DOCX or TXT file, or paste text. Text is extracted with `pdf-parse` / `mammoth`
  (`lib/extract-text.ts`).
- **Retrieval over a real law corpus.** A Python service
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
- **Agent research step** (`lib/agent.ts`). Before the review, a bounded tool-calling loop
  (AI SDK `generateText`, at most 4 steps, 25 s) lets the model call `search_law` for clauses
  the first pass found nothing for, and `get_section` to read a whole section. Every section
  it sees joins the citation pool with an id it can cite. If the loop fails, the review runs
  on the first-pass sections. The steps (tool, input, results, time) are returned and shown
  in the UI under "Agent research steps".
- **check_clause.** A risk whose quoted clause does not appear in the document (ignoring case,
  quotes and spacing) is dropped in code, like a risk without a valid citation.
- The UI shows citation chips on each finding and a citations panel linking to the official
  text. All document text and model output is HTML-escaped (`lib/highlight.ts`).
- **MCP server** (`services/retrieval/retrieval/mcp_server.py`): read-only `search_law` and
  `get_section` for Claude Desktop or any MCP client. See [docs/mcp.md](docs/mcp.md).
- **Upload limits** (`lib/upload.ts`): file size (`MAX_FILE_SIZE_MB`, default 10), type checked
  by extension *and* first bytes, PDF page limit (50), text limit (120,000 characters), a 20 s
  parsing timeout, a per-IP rate limit, generic error messages and security headers.

### Evals

Run with `python evals/run_retrieval.py` (from `services/retrieval` after `pip install -e .`).

**Retrieval** — 48 hand-labelled questions (`evals/retrieval.jsonl`), keyword search as in the
live demo, run 2026-12-19. CI fails if a metric drops below `evals/thresholds.yaml`.

| Questions | n | recall@1 | recall@3 | recall@5 | MRR |
|---|---|---|---|---|---|
| all | 48 | 0.73 | 0.81 | 0.83 | 0.77 |
| Czech questions, Labour Code | 26 | 0.73 | 0.89 | 0.92 | 0.80 |
| English questions, GDPR | 16 | 1.00 | 1.00 | 1.00 | 1.00 |
| English questions, Czech law | 4 | 0.00 | 0.00 | 0.00 | 0.00 |
| Czech questions, GDPR | 2 | 0.00 | 0.00 | 0.00 | 0.00 |

What this shows: keyword search does not cross languages at all, which is why the agent is told
to search in the law's language. The GDPR questions were written with words close to the article
titles, so 1.00 there is optimistic. The labels were written by the author, not a lawyer.

**Answers** — 12 short documents (`evals/answers.jsonl`): 8 with a known risk, 2 with nothing
legal in them, 2 with a prompt injection. `python evals/run_answers.py --url <deployed app>`
(or the manual "Answer evals" workflow) checks, without an LLM judge: citation validity, that
quoted clauses are verbatim, that the expected section is cited, that harmless documents get
no risks, and that injected instructions are not obeyed.

### How retrieval is tested

- Unit tests cover the chunker (Czech and EU layouts), BM25, RRF and the in-memory index,
  the API, and the licence gate in ingestion. They use **synthetic** fixture texts, not
  real law.
- The same hybrid SQL that runs in production is tested against a real Postgres + pgvector
  database in CI.
- The corpus fetcher (`python -m retrieval.fetch`) is unit-tested on small samples of the
  e-Sbírka and Official Journal formats.

### Corpus and sample queries (run 2026-12-19, local Postgres 16 + pgvector)

| Source | Version | Sections | Chunks |
| --- | --- | --- | --- |
| Czech Labour Code, 262/2006 Sb. (e-Sbírka open data) | consolidated, in force from 2026-11-01 | 430 | 1,177 |
| GDPR, Regulation (EU) 2016/679 (Publications Office, OJ text) | OJ L 119, 4.5.2016 | 99 | 390 |

`python -m retrieval.sample_queries` (10 questions in `data/sample_questions.yaml`, top 3):
all 10 returned cited sections; the hand-picked expected section was in the top 3 for 7 of 10.
The 3 misses: "výpovědní doba" (§ 51 not retrieved), an English question about the Czech
non-compete clause (§ 310), and GDPR lawful bases (Article 6). This is a smoke test, not an
eval: 10 questions with unverified labels. Licences and source URLs for each text are recorded
in `data/sources.yaml`.

## Limitations

These are true of the current code:

- **Small corpus.** Only the Czech Labour Code and GDPR. The Labour Code text is the
  consolidated version in force on 2026-12-19 (from 2026-11-01); a new version starts
  2027-01-01 and the text must be re-fetched (`python -m retrieval.fetch`) and re-ingested.
  e-Sbírka consolidated texts are informative; the promulgated text is binding.
- **GDPR is the original Official Journal text;** later corrigenda are not applied.
- **Long sections are truncated for embeddings.** The embedding model reads about 128 tokens,
  so the vector side only sees the start of a long paragraph (full-text search sees all of
  it). Cross-language retrieval (English question, Czech law) is weak in the sample run.
- **Free Gemini tier is for demos only.** On Google's unpaid quota, submitted text and answers
  may be used to improve Google products and read by human reviewers, and Google's terms limit
  unpaid use for end users in the EEA. Do not upload confidential or personal documents to the
  demo; a paid key (or another provider) is needed before real use.
- **Long documents are only partly searched.** The first 32,000 characters (about 15 pages) are
  matched against the law corpus; the model still reads the whole text.
- **AI observations have no legal basis attached.** Besides law-cited risks, the model lists
  practical warning signs (for example an upfront fee or a sender claiming to be an authority).
  These are the model's opinion, cite no law and are not checked against the corpus.
- **Scanned or badly encoded PDFs need Gemini.** With a Gemini key, PDFs are transcribed by the
  model (better for scans and broken Cyrillic text layers); with only OpenAI, or if transcription
  fails, the local text extractor is used and such PDFs may come out empty or garbled.
- **The live demo searches by keywords only.** Without `RETRIEVAL_URL` there is no semantic
  match: a question worded differently from the law can miss the right section, and any shared
  word counts as a hit, so there is no "nothing relevant found" threshold in this mode.
- **Not yet deployed to Supabase.** Ingestion has been run against a local Postgres only.
- **Evals are small.** 48 retrieval questions and 12 answer cases, labelled by the author. The
  hybrid (vector) search and the similarity threshold (0.35) are not evaluated yet; only the
  keyword search the demo uses is. Answer evals need a deployed app and spend its model quota,
  so they run by hand, not on every commit.
- **The agent adds a model call.** On the free Gemini tier this makes a review slower and uses
  more quota; it can run out under load (the review then fails with a generic error).
- **The rate limit is per server instance** (in memory), so it slows abuse rather than stopping
  it. A shared store is needed before paid use.
- **No Content-Security-Policy yet** (other security headers are set).
- **Prompt-injection defence:** the document is marked as untrusted, tools are read-only, and
  findings without a citation or a verbatim quote are dropped in code. Two injection cases are in
  the answer evals; that is a smoke test, not proof of resistance.
- **No auth and no deployment.** The Supabase schema (with Row Level Security and
  `organization_id` on tenant data) exists as a migration but is not deployed.

## Tech stack

- Next.js 15, React 19, Tailwind CSS 4, Framer Motion
- Vercel AI SDK (`generateObject`) with Gemini (free tier) or OpenAI, Zod, `pdf-parse`, `mammoth`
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
cp .env.example .env.local        # then put a Gemini or OpenAI key in .env.local
npm run dev                       # http://localhost:3000
# retrieval service (needs DATABASE_URL with the migration applied):
cd services/retrieval && pip install -e . && uvicorn retrieval.api:app
```

Checks (the same ones CI runs):

```bash
npm run lint && npm run typecheck && npm test && npm run build
cd services/retrieval && pip install -e '.[dev]' && ruff check . && pytest -q
```

## Deployment

- **Web app:** Vercel, deployed from `main`. Needs a model key: `GOOGLE_GENERATIVE_AI_API_KEY`
  (Gemini free tier from Google AI Studio, used first; model via `GEMINI_MODEL`, default
  `gemini-flash-latest`) or `OPENAI_API_KEY` (+ `OPENAI_MODEL`).
- **Law search, current demo:** keyword (BM25) search runs inside the web app over
  `data/chunks.json`, so the demo needs no second server. The file is generated from the law
  texts with `python -m retrieval.ingest --sources ../../data/sources.yaml --export-json
  ../../data/chunks.json`; a test fails if it is out of date.
- **Law search, hybrid (optional):** set `RETRIEVAL_URL` to the Python service and the web app
  uses hybrid search (vectors + full text) instead. `render.yaml` and the Dockerfile deploy it
  to a Render free web service (512 MB RAM, sleeps after 15 minutes idle), with the corpus
  embedded at image build time (`CORPUS_VECTORS`). Not running yet: no free host is set up.
  Hugging Face Spaces was tried, but Docker Spaces now need a paid plan for new accounts.

## Roadmap

| Phase | Scope | Status |
|---|---|---|
| 0 | Tests, CI, security policy, honest README | Done |
| 1 | Law corpus (Czech Labour Code, GDPR) with legal-structure chunking, hybrid search (pgvector + full-text), cited answers | Done (cloud deploy in progress) |
| 2 | Bounded agent loop with `search_law`, `get_section`; `check_clause` verification in code | Done |
| 3 | Python MCP server exposing read-only law search | Done (local, stdio) |
| 4 | Golden eval sets: retrieval metrics gating CI; deterministic answer evals (citations, verbatim quotes, refusal, injection) | Done (small sets) |
| 5 | Upload and API hardening | Done; still open: shared rate limit, CSP, auth, Supabase deploy |

## Security

See [SECURITY.md](SECURITY.md).
