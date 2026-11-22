# QuoteIQ

Quotation management with AI deal insights. NestJS GraphQL backend, React (Vite) frontend, and a read-only MCP server.

## Layout

- `backend/`: NestJS 11, code-first GraphQL (Apollo), Prisma 6 on Postgres + pgvector, RabbitMQ, Redis.
  - `src/modules/<feature>/`: one folder per feature, holding module, resolver, service, `*.entity.ts` GraphQL types, `dto/`, and a `*.spec.ts` next to each file.
  - `src/common/`: cross-cutting code such as guards, logger, tracing, resilience, config and the token store.
  - `prisma/schema.prisma` and `prisma/migrations/`.
  - `evals/`: the LLM eval suite and gate, with `baseline.json`.
  - `test/`: e2e tests against a real Postgres in Docker.
- `frontend/`: React + Apollo Client + Vitest; Playwright tests live in `e2e/`. Pages are in `src/pages`, and GraphQL operations in `src/graphql`.
- `mcp-server/`: stdio MCP server with `search_playbook` and `get_quotation`; it calls the API as the signed-in user.

## Commands

| What | Command |
|---|---|
| Backend unit tests | `npm --prefix backend test` |
| Backend coverage | `npm --prefix backend run test:cov` |
| Backend e2e (needs Docker) | `npm --prefix backend run test:e2e:local` |
| LLM eval and gate | `npm --prefix backend run eval`, then `npm --prefix backend run eval:gate` |
| Frontend tests | `npm --prefix frontend run test -- --run` |
| Frontend build | `npm --prefix frontend run build` |
| Lint | `npm --prefix backend run lint:check`, `npm --prefix frontend run lint` |

Husky enforces quality gates:
- **pre-commit:** builds the frontend and runs all unit tests.
- **pre-push:** runs the coverage gates and the backend e2e tests.

The coverage thresholds are:
- **Backend:** statements 95, branches 85, functions 90, lines 95.
- **Frontend:** 95/90/90/95.

Never bypass the hooks with `--no-verify`.

## Conventions

- **Tests:**
  - Every behaviour change ships with a test.
  - For a bug fix, confirm that the new test fails on the old code.
- **Comments:**
  - Explain *why* (the constraint or the incident), not what the code does.
  - Keep them short.
- **Errors in logs:** use `describeError()` from `common/helper`. Never interpolate an error object, because it prints `[object Object]`.
- **Never log secrets or tokens,** including public quote tokens.
- **LLM models:**
  - Models are pinned in `modules/ai/model-catalog.ts`; never discovered at runtime.
  - Changing a pin is a config change and must pass the eval gate.
- **LLM output is untrusted:**
  - validate structured output with Zod;
  - check citations against the retrieved chunks;
  - refuse when retrieval is weak.
- **Events go through the outbox table.** Never publish to RabbitMQ inside a request.
- **External dependencies (Redis, RabbitMQ, Groq, OpenAI) can be down.** Fail fast, degrade gracefully, and don't hang requests.
- **Schema changes:**
  - Write a Prisma migration; never use `db push` against a shared database.
  - Regenerate the client in the main checkout only.

## Working rules

- **Never `git commit` or `git push` without my explicit approval.** Propose a one-line commit message with no body and no attribution, then wait.
- **Work on a branch, never directly on `main`.**
- **After every bug fix, append an entry to `docs/lessons_learned.md`:** location, symptom, root cause, fix, interview angle.
- **Before proposing a commit, check `docs/architecture-decisions.md`** and update any section the change affects. Security fixes always go in §13.
- **Use your own Docker containers** with distinct names and ports for benchmarks or worktree runs. Never reuse `backend-test-db-1` on port 5433.
- **Say what you verified and what you inferred.** Report failing tests with their output.
