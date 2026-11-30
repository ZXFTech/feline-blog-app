# 0012 · Workspace Agent v0.1

**Status**: In Progress  
**Date**: 2026-09-26  
**Scope**: Server Agent and Checklist creation only. The user approved direct execution when the creation request is clear.

The `POST /api/agent` route accepts an authenticated text request and IANA time zone. MiniMax M2.7 uses AI SDK structured tool calling. The only business tool, `createChecklistWithItems`, receives `{ title, scheduledDate, items }` under a strict schema. It rejects authority fields and unparsed dates. The service generates the idempotency ID and delegates to the existing `createChecklist` Action, which reauthenticates the user and creates the Checklist and all items inside its existing Prisma transaction.

The current Checklist model has `name` and `expiresAt`, rather than `title` and `scheduledDate`. The Tool maps `title` to `name` and a date to 23:59 in the request's validated IANA time zone. A missing or ambiguous date prompts a question. This gives date only requests a deterministic meaning without changing current Checklist behavior or adding a database migration. The Agent does not promise a push reminder.

The route checks Origin, authentication, an initial server user allowlist, request size and time. It streams SDK UI events without model reasoning. Development logging emits request, tool selection, bounded tool input, and success or error status, without credentials or headers. The feature is disabled by default. Broader deployment needs shared rate and spend limits.

The prior confirmation panel and mutation ticket design was removed when the user changed v0.1 to immediate creation and backend only. No Todo, Blog, update, delete, SQL Tool, browser automation or multi agent capability is included.

## Verification

- `pnpm ai:compatibility -- --china` checks real MiniMax Anthropic compatible structured tool calls, including streaming and dependent calls, against fake in memory tools. It must pass before setting `ASSISTANT_COMPATIBILITY_VERIFIED` to the model ID.
- `pnpm test:e2e:agent --project=desktop` with `AGENT_LIVE_E2E=true` uses an allowlisted local test account and uniquely named Checklist. It verifies the actual next Tuesday and all three items, then removes only its own Checklist.
- Typecheck, lint, relevant Vitest tests, build and database boundary checks are release gates. No commit or automatic Accepted status.

## Verified on 2026-09-26

- The official China MiniMax Anthropic compatible provider passed the independent structured tool calling probe in three streaming and three nonstreaming cases. The separate OpenAI compatible probe was not stable through its third round and is not used by this Agent.
- The real local desktop test passed: MiniMax selected `createChecklistWithItems`, used a server supplied date for “下周二”, and the existing Action persisted one Checklist with the three requested items. The test cleaned up its uniquely named record.
- `pnpm test` passed 103 files and 536 tests. `pnpm lint`, `pnpm typecheck`, `pnpm build`, Prettier checks and the database boundary check passed. A targeted route test was rerun after restricting untrusted history to user messages only.
