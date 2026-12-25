# Architecture

## Request lifecycle

1. Founder submits a goal to `POST /api/tasks`.
2. The CEO agent asks the configured LLM provider to create a structured plan.
3. The department manager validates each assignment and normalizes unknown departments to Operations.
4. The API persists the mission and queued work items in SQLite.
5. The dashboard reads missions from `GET /api/tasks` and renders the CEO plan.

## Current boundaries

- Work items are planned and queued; they are not yet executed.
- LLM calls are isolated behind `LLMProvider`.
- No arbitrary code execution or external account access exists.
- Production deployment, destructive operations, payments and secrets access must use explicit founder approvals.

## Next implementation milestones

- Add a durable job queue and per-work-item execution state.
- Add manager-specific agent prompts and tools.
- Add human approval records and audit events.
- Add WebSocket/SSE progress updates and notification preferences.
- Add authentication, team membership and PostgreSQL before multi-user deployment.
