# CLAUDE.md

Rules for working on this repo.

## Project

Chat with your documents: Next.js + Tailwind frontend (`web/`), Express + TypeScript API (`api/`), Postgres + pgvector. RAG built from scratch: no LangChain, no ready-made "chat with docs" products.

## Hard rules

- **Privacy:** every query that touches user data filters by `user_id`, and the user id comes from `req.userId` (the session), never from the request body or params. All queries live in `api/src/db/`.
- **Raw SQL only, always parameterized** (`$1, $2`). Never build SQL with string interpolation of user input.
- **Never show an unverified answer.** Answers must cite sources; citations are checked server-side. When in doubt, refuse.
- **Delete means gone:** no soft deletes, no stored raw files. Deletes cascade.
- **No secrets in the repo.** Env vars only. `.env`, cookies and test PDFs stay out of git.
- **Errors:** throw `AppError(status, code, message)` for expected errors. Don't swallow errors or return error strings from query functions.
- **Return 404, not 403,** for resources that belong to someone else.

## How I want help

- Keep providers isolated: embeddings only in `lib/embed.ts`, LLM only in `lib/llm.ts`.
- Pure logic (chunking, citations, sampling) gets unit tests with vitest.
- Commit a feature and its tests together, conventional commit messages (`feat:`, `fix:`, `chore:`).
- Run `npx tsc --noEmit` and `npm test` in `api/` before saying something works.

## Commands

- API: `cd api && npm run dev` / `npm test` / `npm run build`
- Web: `cd web && npm run dev` / `npm run build`
- Schema: `api/db/schema.sql` (run once against the database)