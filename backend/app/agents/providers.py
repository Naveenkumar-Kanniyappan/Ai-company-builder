import json
import httpx
from app.config import settings

SYSTEM_PROMPT = """You are the CEO planner of a safe software company. Return ONLY valid JSON:
{"title":"short task title","items":[{"department":"Development|Research|QA|DevOps|Marketing|Operations","title":"work item","description":"specific deliverable"}]}.
Create 2-6 ordered work items. Do not claim work has been completed. Never propose spending money, accessing secrets, deleting data, or production deployment without human approval."""

class LLMProvider:
    async def plan(self, goal: str) -> dict:
        provider = settings.llm_provider.lower()
        if provider == "openai" and settings.openai_api_key:
            return await self._openai_json(SYSTEM_PROMPT, goal)
        if provider == "ollama":
            try:
                return await self._ollama_json(SYSTEM_PROMPT, goal)
            except (httpx.HTTPError, ValueError, KeyError):
                pass
        return self._fallback(goal)

    async def execute(self, goal: str, item: dict, model: str, max_tokens: int) -> tuple[str, dict]:
        if settings.llm_provider.lower() != "openai" or not settings.openai_api_key:
            raise RuntimeError("OpenAI provider is not configured; execution is disabled.")
        from openai import AsyncOpenAI
        client = AsyncOpenAI(api_key=settings.openai_api_key)
        response = await client.chat.completions.create(
            model=model or settings.openai_model,
            max_tokens=max_tokens,
            temperature=0.2,
            messages=[
                {"role": "system", "content": "You are a specialist AI employee in a supervised company. Complete only the assigned work product. Do not execute tools, access external systems, claim deployment, spend money, modify databases, or claim tests ran unless evidence is provided. Produce a concise, useful deliverable with assumptions, steps, risks and validation checklist."},
                {"role": "user", "content": f"Company goal: {goal}\nDepartment: {item['department']}\nAssignment: {item['title']}\nDetails: {item['description']}\nReturn the deliverable."}
            ],
        )
        message = response.choices[0].message.content or ""
        usage = response.usage
        return message, {"input_tokens": usage.prompt_tokens if usage else 0, "output_tokens": usage.completion_tokens if usage else 0}

    async def _openai_json(self, system: str, user: str) -> dict:
        from openai import AsyncOpenAI
        client = AsyncOpenAI(api_key=settings.openai_api_key)
        response = await client.chat.completions.create(
            model=settings.openai_model, response_format={"type": "json_object"},
            messages=[{"role": "system", "content": system}, {"role": "user", "content": user}], temperature=0.2)
        return json.loads(response.choices[0].message.content or "{}")

    async def _ollama_json(self, system: str, user: str) -> dict:
        async with httpx.AsyncClient(timeout=90) as client:
            response = await client.post(f"{settings.ollama_base_url.rstrip('/')}/api/chat",
                json={"model": settings.ollama_model, "stream": False, "format": "json",
                      "messages": [{"role": "system", "content": system}, {"role": "user", "content": user}]})
            response.raise_for_status()
            return json.loads(response.json()["message"]["content"])

    def _fallback(self, goal: str) -> dict:
        return {"title": goal.strip().splitlines()[0][:80], "items": [
            {"department": "Research", "title": "Clarify requirements", "description": "Identify users, constraints, acceptance criteria and dependencies."},
            {"department": "Development", "title": "Build the solution", "description": "Implement the smallest complete solution matching the goal."},
            {"department": "QA", "title": "Validate deliverables", "description": "Review implementation against acceptance criteria and report gaps."}]}
