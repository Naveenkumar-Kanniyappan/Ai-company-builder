# Windows setup and validation

## Current implementation boundary

This repository currently provides:
- FastAPI backend with SQLite persistence.
- OpenAI-powered CEO mission planning when `OPENAI_API_KEY` is configured.
- Department assignment/planning and manual mission status tracking.
- AI employee profile CRUD (name, role, department, model label, monthly budget field, permissions field).
- React web dashboard and an Expo React Native Android client.

The following are not implemented yet and must not be represented as working features:
- Independent LLM-powered department managers.
- Manager-controlled dynamic hiring/termination decisions.
- Autonomous worker execution or code changes.
- Enforced per-employee permissions or actual token/cost metering.
- QA execution/rework loop, human approval workflow, GitHub write access.
- Telegram/email notifications or production deployment automation.

A budget value and permission list are currently stored as employee metadata; they are not runtime enforcement.

## Windows prerequisites

- Python 3.12
- Node.js 22 LTS or newer compatible with the package dependencies
- Git
- OpenAI API key (stored only in the local backend environment file)

## Backend (PowerShell)

```powershell
cd backend
py -3.12 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
pip install -r requirements.txt
pip install pytest
Copy-Item .env.example .env
```

Edit `backend/.env` locally and set `OPENAI_API_KEY`. Do not commit this file.

Run checks and start the API:

```powershell
pytest -q
python -m uvicorn app.main:app --reload
```

API health: http://localhost:8000/health
API docs: http://localhost:8000/docs

## Web frontend (new PowerShell window)

```powershell
cd frontend
npm install
npm run build
npm run dev
```

Open http://localhost:5173.

## Android app (optional)

```powershell
cd mobile
npm install
npm run typecheck
npx expo start
```

For a physical Android phone, create `mobile/.env` with `EXPO_PUBLIC_API_URL` set to the Windows PC's LAN IP and port 8000. Start FastAPI with `--host 0.0.0.0` and allow the port through Windows Firewall only on a trusted private network.

## Validation

GitHub Actions runs backend unit tests and Python compilation, frontend production build, and mobile TypeScript checks on pushes and pull requests. A green CI run verifies those checks only; it does not prove the OpenAI live API call or autonomous agent execution works.

## Security

Never expose an API key in source code, screenshots, issue reports, or chat. Rotate any key that has been exposed publicly. Keep the backend environment file out of Git. Use a low-spend API project/key while testing.
