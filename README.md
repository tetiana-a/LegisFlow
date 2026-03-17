# LegisFlow — AI Legal Compliance Agent

LegisFlow is a production-style MVP for legal and compliance review.
It accepts **PDF / DOCX / TXT** documents, extracts text, runs an AI review, and returns a structured list of risky clauses with severity, explanation, and recommendations.

## What this MVP does

- Upload a contract or HR document
- Extract text from PDF / DOCX on the server
- Run AI analysis with structured JSON output
- Highlight risky snippets in the extracted document view
- Show a clean dashboard for legal, HR, and SMB workflows

## Tech stack

- **Frontend:** Next.js 15, React 19, Tailwind CSS 4, Framer Motion
- **Backend:** Next.js Route Handler
- **AI:** Vercel AI SDK + OpenAI structured output
- **Parsing:** `pdf-parse`, `mammoth`
- **Design:** Glassmorphism legal-tech dashboard

## Project structure

```text
legisflow/
├─ app/
│  ├─ api/analyze/route.ts
│  ├─ globals.css
│  ├─ layout.tsx
│  └─ page.tsx
├─ components/
│  └─ risk-badge.tsx
├─ lib/
│  ├─ extract-text.ts
│  ├─ highlight.ts
│  ├─ knowledge.ts
│  └─ types.ts
├─ .env.example
├─ next.config.ts
├─ package.json
├─ postcss.config.mjs
├─ tsconfig.json
└─ README.md
```

## Local запуск

### 1. Створити проект

```bash
npm install
cp .env.example .env.local
```

### 2. Додати ключі

У `.env.local`:

```env
OPENAI_API_KEY=your_openai_api_key_here
OPENAI_MODEL=gpt-4o-mini
MAX_FILE_SIZE_MB=10
```

### 3. Запустити локально

```bash
npm run dev
```

Відкрити:

```text
http://localhost:3000
```

## Як працює pipeline

1. User uploads file.
2. API route receives file in `FormData`.
3. `extractDocumentText()` extracts raw text.
4. Text is chunked.
5. Small compliance knowledge snippets are selected as lightweight retrieval context.
6. AI returns structured findings with clause, severity, reason, and suggestion.
7. Frontend highlights matched text and renders risk cards.

## Deployment plan (Vercel)

### Option A — fastest MVP deployment

1. Push project to GitHub
2. Go to Vercel
3. Import repository
4. Add environment variables:
   - `OPENAI_API_KEY`
   - `OPENAI_MODEL`
   - `MAX_FILE_SIZE_MB`
5. Deploy

### Option B — production hardening after MVP

After MVP works, add:

- Supabase Postgres + pgvector for persistent legal knowledge base
- Auth (Clerk or Supabase Auth)
- Signed upload storage
- Audit logs
- PDF.js true viewer with page-level highlighting
- Team workspaces
- Stripe subscriptions
- Region-specific law packs (GDPR / Czech labor / EU employment / vendor contracts)

## Git commands

```bash
git init
git add .
git commit -m "Initial LegisFlow MVP"
git branch -M main
git remote add origin YOUR_GITHUB_REPO_URL
git push -u origin main
```

## Production roadmap

### Phase 1 — MVP
- file upload
- extraction
- structured AI findings
- dashboard UI

### Phase 2 — better legal retrieval
- Supabase pgvector
- law snippets by jurisdiction
- saved clause library

### Phase 3 — enterprise version
- auth + roles
- team review flow
- comments
- exports to PDF / DOCX
- billing
- usage analytics

## Important note

This project is a **compliance assistant**, not a law firm.
For real legal disputes or regulated advice, a qualified lawyer should review the result.
