# AI Company Builder

An autonomous, multi-agent company operating system. A CEO agent turns a user's goal into a plan, delegates work to department managers, tracks execution, and reports progress.

## Architecture (MVP)

- **CEO** — understands the goal and creates a structured execution plan.
- **Department managers** — Development, Research, QA, DevOps, Marketing and Operations.
- **Task API** — creates and tracks company tasks.
- **LLM provider** — OpenAI or local Ollama; deterministic fallback when no key is configured.
- **Persistence** — SQLite by default; PostgreSQL can be configured later.

## Quick start

### Backend

```bash
cd backend
python -m venv .venv
# Windows: .venv\\Scripts\\activate
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
uvicorn app.main:app --reload
```

API docs: http://localhost:8000/docs

### Configuration

Set `LLM_PROVIDER=ollama` and `OLLAMA_MODEL=qwen2.5-coder:7b` to use a local Ollama model, or set `LLM_PROVIDER=openai` and `OPENAI_API_KEY` for OpenAI.

No API key is required to run the MVP in fallback mode.

## Safety

This MVP only plans and records work. It does not run shell commands, deploy to production, spend money, or access external accounts. Those capabilities will require explicit approval gates.

## Roadmap

1. CEO planning and department delegation (current)
2. Persistent execution queue and live task updates
3. Department-specific agent tools and QA feedback loops
4. Web dashboard and notifications
5. GitHub, deployment and business integrations with approval policies
