# Naveen Tech — AI Company Builder

Naveen Tech is a founder-controlled AI company workspace. The current release includes CEO mission planning, department delegation, persistent mission tracking, department views, and AI employee profile management.

## Current release: v0.2

- **CEO mission planner** — turns a goal into a structured department plan using OpenAI.
- **Department workspace** — Research, Development, QA, DevOps, Marketing and Operations.
- **Mission tracking** — view plans and update delegated work item states.
- **AI employee registry** — create specialist employee profiles, assign a department/model, set monthly budget limits and choose allowed permissions.
- **Founder controls** — pause/reactivate or remove employee profiles.
- **Persistence** — SQLite by default.
- **Provider status** — dashboard reads the configured provider from the backend.

> Important: employee profiles and task status tracking are implemented. Autonomous employee execution, automatic manager hiring decisions, actual budget metering, tool execution, and approval workflows are not yet implemented. Status changes in the dashboard are manual tracking, not proof that an agent completed the work.

## Windows quick start

### Backend (PowerShell)

```powershell
cd backend
py -3.12 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
pip install -r requirements.txt
Copy-Item .env.example .env
```

Edit `.env` locally:

```env
LLM_PROVIDER=openai
OPENAI_API_KEY=your_new_openai_api_key
OPENAI_MODEL=gpt-4o-mini
DATABASE_URL=sqlite:///./ai_company_builder.db
```

Never commit `.env` or share the API key in screenshots/chat.

Start the API:

```powershell
python -m uvicorn app.main:app --reload
```

API docs: http://localhost:8000/docs

### Frontend (new PowerShell window)

```powershell
cd frontend
npm install
npm run dev
```

Open http://localhost:5173.

## API endpoints

- `GET /health`, `GET /api/config`
- `GET /api/departments`
- `GET/POST /api/employees`
- `PATCH/DELETE /api/employees/{id}`
- `GET/POST /api/tasks`
- `GET /api/tasks/{id}`
- `PATCH /api/tasks/{id}/work-items/{index}/status`

## Safety

The current release plans and tracks work only. It does not execute arbitrary shell commands, deploy to production, spend money, or access external accounts. Keep these restrictions until explicit approval gates and auditable tool permissions are implemented.

## Roadmap

1. CEO planning, department assignment and founder dashboard (implemented)
2. Department-specific manager agents and dynamic employee hiring decisions
3. Persistent execution queue and real worker execution
4. QA feedback/rework loop and approval gates
5. Budget metering, audit logs and notifications
6. GitHub, deployment and business integrations
