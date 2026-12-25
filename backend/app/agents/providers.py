import json
import httpx
from app.config import settings

SYSTEM_PROMPT = """You are the CEO planner of an autonomous software company.
Convert the user's goal into a safe, practical execution plan.
Return ONLY valid JSON: {"title":"short task title","items":[{"department":"Development|Research|QA|DevOps|Marketing|Operations","title":"work item","description":"specific deliverable"}]}.
Create 2-6 ordered work items. Do not claim work has been completed.
Never propose spending money, accessing secrets, deleting data, or production deployment without human approval."""

class LLMProvider:
    async def plan(self, goal: str) -> dict:
        provider = settings.llm_provider.lower()
        if provider == "openai" and settings.openai_api_key:
            return await self._openai(goal)
        if provider == "ollama":
            try:
                return await self._ollama(goal)
            except (httpx.HTTPError, ValueError, KeyError):
                pass
        return self._fallback(goal)

    async def _openai(self, goal: str) -> dict:
        from openai import AsyncOpenAI
        client = AsyncOpenAI(api_key=settings.openai_api_key)
        response = await client.chat.completions.create(
            model=settings.openai_model,
            response_format={"type": "json_object"},
            messages=[{"role": "system", "content": SYSTEM_PROMPT}, {"role": "user", "content": goal}],
            temperature=0.2,
        )
        return json.loads(response.choices[0].message.content or "{}")

    async def _ollama(self, goal: str) -> dict:
        async with httpx.AsyncClient(timeout=90) as client:
            response = await client.post(
                f"{settings.ollama_base_url.rstrip('/')}/api/chat",
                json={"model": settings.ollama_model, "stream": False,
                      "format": "json",
                      "messages": [{"role": "system", "content": SYSTEM_PROMPT},
                                   {"role": "user", "content": goal}]},
            )
            response.raise_for_status()
            return json.loads(response.json()["message"]["content"])

    def _fallback(self, goal: str) -> dict:
        return {
            "title": goal.strip().splitlines()[0][:80],
            "items": [
                {"department": "Research", "title": "Clarify requirements",
                 "description": "Identify users, constraints, acceptance criteria and dependencies."},
                {"department": "Development", "title": "Build the solution",
                 "description": "Implement the smallest complete solution matching the goal."},
                {"department": "QA", "title": "Validate deliverables",
                 "description": "Review implementation against acceptance criteria and report gaps."},
            ],
        }
