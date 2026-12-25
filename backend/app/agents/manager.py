from app.schemas import WorkItem

DEPARTMENTS = {"Development", "Research", "QA", "DevOps", "Marketing", "Operations"}

class DepartmentManager:
    """Validates and owns work delegated to one department."""

    def assign(self, item: dict) -> WorkItem:
        department = item.get("department", "Operations")
        if department not in DEPARTMENTS:
            department = "Operations"
        return WorkItem(
            department=department,
            title=str(item.get("title", "Untitled task"))[:160],
            description=str(item.get("description", ""))[:2000],
            status="queued",
        )
