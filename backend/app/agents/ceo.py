from app.agents.manager import DepartmentManager
from app.agents.providers import LLMProvider

class CEOAgent:
    def __init__(self):
        self.provider = LLMProvider()
        self.manager = DepartmentManager()

    async def create_plan(self, goal: str) -> dict:
        raw = await self.provider.plan(goal)
        items = raw.get("items", [])
        if not isinstance(items, list):
            items = []
        work_items = [self.manager.assign(item) for item in items[:6] if isinstance(item, dict)]
        if not work_items:
            fallback = self.provider._fallback(goal)
            work_items = [self.manager.assign(item) for item in fallback["items"]]
        return {"title": str(raw.get("title") or goal[:80])[:200],
                "items": [item.model_dump() for item in work_items]}
