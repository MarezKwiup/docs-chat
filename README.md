# Docs Chat

Upload your PDFs and ask questions about them in plain language. Every answer shows the document and page it came from, and when the answer isn't in your documents, the app says so instead of guessing.

**Live:** https://docs-chat-beta.vercel.app

> The API runs on Render's free tier, which sleeps when idle. The first request after a while can take about 50 seconds while it wakes up.

## How to run it locally

You need Node 22+, a Postgres database with the `pgvector` extension (I used [Neon](https://neon.tech)), an Anthropic API key and a Voyage AI API key.

```bash
# 1. Create the tables (once)
psql "$DATABASE_URL" -f api/db/schema.sql

# 2. API
cd api
cp .env.example .env   # fill in the values
npm install
npm run dev            # http://localhost:4000

# 3. Web (new terminal)
cd web
echo "API_URL=http://localhost:4000" > .env
npm install
npm run dev            # http://localhost:3000
```

Tests: `cd api && npm test`

## How it works

```
Browser ──► Next.js (Vercel) ──/api/* proxy──► Express API (Render) ──► Postgres + pgvector (Neon)
                                                      │
                                                      ├──► Voyage AI (embeddings)
                                                      └──► Anthropic Claude (answers, overviews)
```

**Upload**

1. The PDF is checked (real PDF by its first bytes, max 20 MB) and kept in memory only. It's never written to disk or stored anywhere.
2. Text is extracted page by page. Text items are regrouped into lines by their position on the page, and wide gaps become ` | `, so table rows stay together (`Pro | $49 | 5 seats | 30 days`) instead of turning into a jumble.
3. Each page is split into ~1000-character chunks with overlap. A chunk never crosses a page, so every citation points to one exact page.
4. Chunks are embedded with Voyage and saved. In the same transaction, the new version is marked ready and older versions are deleted.
5. A short overview (summary, key points with page numbers, suggested questions) is generated in the background.

**Question**

1. Hybrid search in one SQL query: vector similarity (meaning) plus Postgres full-text search (exact terms like clause numbers, codes, names), merged with reciprocal rank fusion.
2. If nothing relevant comes back, the app refuses without calling the LLM.
3. Claude gets the top chunks as numbered sources and must cite one for every claim, or reply `NOT_FOUND`.
4. The server checks the citations: made-up source numbers are removed, and an answer with no valid citation is not shown.
5. The UI shows each citation as a clickable number that opens the exact passage, document name and page.

## How it handles what users told us

| What users said | What the app does |
|---|---|
| "A wrong answer is worse than no answer, and I need to see where it came from" | Refuses at three points (weak retrieval, model says not found, no valid citation). Every answer links to the exact passage and page. |
| "My documents are private" | Every query is filtered by the user id from the session cookie, never from the request. Deleting returns 404 (not 403) for other people's documents, so it doesn't even confirm they exist. Tested with two users (see below). |
| "I upload newer versions" | Same file name = new version. Old chunks keep answering until the new version is fully processed, then they're deleted in the same transaction. Only `ready` versions are searched. |
| "Long PDFs full of tables" | Layout-aware extraction keeps table rows together, and keyword search finds exact values that embeddings miss. |
| "Written by other people, I don't know what's in them" | Each document gets an overview with key points (each with a page number) and suggested questions you can click. |
| "When I delete something, it's gone" | Hard delete that cascades to versions and chunks. Raw files are never stored, so there's nothing left anywhere. |

## Decisions and trade-offs

- **Postgres + pgvector instead of a vector database.** Users, documents and vectors live in one database, so privacy filters, versioning and deletes are plain SQL in one transaction. With a separate vector DB, "delete means gone" would mean keeping two systems in sync.
- **Raw SQL instead of an ORM.** Retrieval is the core of the product, so I wanted every query visible and tunable. All queries use parameters (`$1`), never string building.
- **Hybrid search.** Embeddings are bad at exact strings like `RS256` or `clause 7.2`; full-text search is bad at paraphrases. Using both covers both.
- **The similarity threshold is a cost filter, not the safety mechanism.** I measured top similarity scores on test questions (Voyage `voyage-4`, cosine):

  | Question type | Top similarity |
  |---|---|
  | Answer in the document | 0.34 – 0.49 |
  | Valid but vaguely worded ("anything related to money?") | 0.18 |
  | Exact-term questions (`RS256`, `M1`) | 0.20 – 0.23 (saved by keyword match) |
  | Off-topic ("capital of France", "write a poem") | 0.12 – 0.18 |
  | On-topic but not in the document ("does he know Kubernetes?") | 0.32 |

  The ranges overlap, so no single threshold separates answerable from unanswerable. The gate (`MIN_SIMILARITY=0.15`) only skips obviously unrelated questions to save cost. Correctness comes from the prompt plus the citation check, which refused the Kubernetes question correctly.
- **Proxying `/api` through Next.js.** The browser only talks to one domain, so the auth cookie is first-party (`httpOnly`, `SameSite=Lax`) and isn't blocked as a third-party cookie.
- **Upload goes through the API in memory and is processed in-process.** Simple, and it means raw files never exist anywhere. In production I'd use presigned S3 uploads, a job queue with retries and immediate deletion of the raw file.
- **Anthropic for answers, Voyage for embeddings.** Anthropic doesn't offer embeddings; Voyage is the provider they recommend. Each provider is isolated in one file (`llm.ts`, `embed.ts`), so swapping is a small change.
- **Chat history isn't stored.** The client sends the last few turns. Less user data on the server, at the cost of losing the conversation on refresh.

## What I chose not to build, and why

- **Scanned PDFs (OCR).** Users get a clear error instead of an empty document. OCR is a separate pipeline with its own accuracy problems.
- **Other file types** (Word, Excel, plain text). PDF covers the stated use case. The pipeline after text extraction is format-independent, so adding formats is mostly new extractors.
- **Streaming answers.** Nicer to watch, but the citation check needs the full answer before it's shown.
- **Saved chat history, sharing, teams.** Each adds more private data to protect. Not needed for the core job.
- **Reranking model.** Hybrid search was good enough on my tests; a reranker is the next step if retrieval misses show up.
- **Job queue, retries, presigned uploads.** See trade-offs. Uploads interrupted by a restart are marked failed with a clear message.
- **Rate limiting, email verification, password reset.** Needed before a real launch (see risks).

## Biggest risks

1. **Cost abuse.** Anyone can sign up and run up embedding and LLM costs. There's no rate limiting or quota yet. This is the first thing I'd add.
2. **Wrong answers can still happen.** The model can misread a table or combine sources wrongly. Citations make this checkable, but users may not check. Complex layouts (multi-column pages, merged table cells, tables split across pages) will extract imperfectly.
3. **Retrieval misses.** If the right chunk isn't retrieved, the app says "not found" even though the answer exists. Safer than a wrong answer, but frustrating. I'd add retrieval evaluation on a labelled question set.
5. **Third-party processing.** Document text is sent to Voyage and Anthropic. Users with strict confidentiality needs should know that.
6. **Prompt injection.** A document can contain instructions aimed at the model. Sources are wrapped as data and the prompt says to ignore instructions in them, which reduces but doesn't remove the risk.
7. **In-process ingestion.** A restart during processing loses that upload (it's marked failed). Fine at this scale, not at real scale.

## Testing

- **Unit tests** (`npm test`): chunking, citation checking and renumbering, overview sampling.
- **End-to-end script:** two fresh users; user A uploads a PDF and asks 15 questions across five categories (in the document, paraphrased, exact terms, off-topic, hallucination bait). User B then checks they see no documents and get no answers from A's document. Results are in the threshold table above.

## AI setup

I built this with Claude as a pair programmer in chat: planning, explaining concepts, reviewing my code and writing parts of it, which I read, typed in and tested myself. [`CLAUDE.md`](./CLAUDE.md) has the rules I worked by. The main prompts the app itself uses are in [`api/src/lib/answer.ts`](./api/src/lib/answer.ts) and [`api/src/lib/overview.ts`](./api/src/lib/overview.ts).

**Where the AI was wrong, and how I caught it:** Claude's first similarity threshold was a guess of 0.3. It wasn't checked against any data. I wrote a test script with questions that should and shouldn't be answerable and logged the top similarity for each. A valid question ("has he worked on anything related to money?") scored 0.184 and was refused, while an unanswerable one scored 0.317 and got through the gate. That showed the threshold idea itself was wrong, not just the number: the scores overlap. I lowered the gate to a cost filter (0.15) and moved the job of refusing to the prompt and citation check.

Smaller ones: it used a `temperature` option the installed Anthropic SDK no longer accepts (caught by the TypeScript compiler), and it computed a timestamp during React render, which the React lint rules flagged.