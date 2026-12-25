# Naveen Tech — AI Company Builder

Naveen Tech is a founder-controlled AI company workspace with a CEO planner, department-specific AI workers, a supervised execution runtime, budget controls, approvals and audit history.

## Implemented in this release

- CEO planning: OpenAI-powered task decomposition into department work items.
- Department managers: validate assignments and dynamically create a default specialist employee when a department has no active worker.
- Supervised AI employee execution: specialists generate bounded text deliverables for assigned work items. Results, errors, token counts and estimated costs are persisted.
- Cost controls: per-mission spending cap, per-employee monthly budget cap, token usage tracking and a configurable model price estimate.
- Founder governance: approval request/decision APIs, audit trail and pause/reactivate/delete employee controls.
- Notifications: optional Telegram Bot API and SMTP email alerts.
- Frontend: Naveen Tech branding, connected mission execution action and generated deliverable display.
- SQLite persistence by default.

## Important execution boundary

This is a supervised AI work-product runtime, not an unrestricted autonomous computer operator. Employees generate plans, code/research/test artifacts as text; they do not run shell commands, commit to GitHub, deploy applications, access arbitrary websites, send payments, or modify production systems. Those integrations require separately configured credentials, least-privilege scopes, explicit approval policies and integration-specific tests. A generated test plan is not proof that tests ran. A generated code snippet is not a deployed feature.

The approval API records founder decisions; it does not yet authorize or trigger external actions. The app is intended for local development until authentication, production secrets management, rate limiting, and tenant isolation are implemented.

## Windows setup

### Backend — PowerShell
```powershell
cd backend
py -3.12 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
pip install -r requirements.txt
if (!(Test-Path .env)) { Copy-Item .env.example .env }
```

Edit `backend/.env` and set `OPENAI_API_KEY`. For API-key protection, set a long random `API_ACCESS_KEY`; then create `frontend/.env.local` with the same value as `VITE_API_KEY`. Leave both blank only for local-only development. Optional Telegram/email settings are listed in `.env.example`. Keep real credentials only in local ignored `.env` files.

Start:
```powershell
python -m uvicorn app.main:app --reload
```
API docs: http://localhost:8000/docs

### Frontend — another PowerShell window
```powershell
cd frontend
npm install
npm run dev
```
Open http://localhost:5173.

## Runtime settings

- `API_ACCESS_KEY`: optional shared API key for `/api/*`; pair it with frontend `VITE_API_KEY` before exposing the API beyond localhost.\n- `MAX_TASK_BUDGET_USD`: hard cap per mission (default $1.00).
- `DEFAULT_EMPLOYEE_MONTHLY_BUDGET_USD`: monthly budget for auto-created department workers (default $5.00).
- `INPUT_COST_PER_MILLION_TOKENS` / `OUTPUT_COST_PER_MILLION_TOKENS`: configurable estimate rates; update them when provider pricing changes.
- `MAX_AGENT_OUTPUT_TOKENS`: maximum response length for each employee.
- `TELEGRAM_BOT_TOKEN` + `TELEGRAM_CHAT_ID`: optional Telegram notification target.
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_USERNAME`, `SMTP_PASSWORD`, `NOTIFICATION_EMAIL`: optional email notifications.

## API

- `GET /health`, `GET /api/config`, `GET /api/departments`
- `GET/POST /api/employees`, `PATCH/DELETE /api/employees/{id}`
- `GET/POST /api/tasks`, `GET /api/tasks/{id}`
- `PATCH /api/tasks/{id}/status`, `PATCH /api/tasks/{id}/work-items/{index}/status`
- `POST /api/tasks/{id}/execute` — run department employees under the configured budget.
- `GET /api/runs`, `GET /api/budget`
- `GET/POST /api/approvals`, `PATCH /api/approvals/{id}`
- `GET /api/audit`

## Validation

Run backend tests:
```powershell
cd backend
pytest -q
```
Run frontend typecheck/build:
```powershell
cd frontend
npm run build
```
