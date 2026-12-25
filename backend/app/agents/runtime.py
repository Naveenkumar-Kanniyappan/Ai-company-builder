import json
from datetime import datetime, timezone
from sqlalchemy.orm import Session
from app.config import settings
from app.models import Employee, AgentRun, AuditLog
from app.agents.providers import LLMProvider

DEPARTMENTS = {
 "Research": ("Research Analyst", "Investigate requirements, options and evidence."),
 "Development": ("Software Engineer", "Produce implementation plans, code and technical deliverables."),
 "QA": ("QA Engineer", "Validate acceptance criteria, identify defects and propose tests."),
 "DevOps": ("DevOps Engineer", "Prepare build, infrastructure and release plans."),
 "Marketing": ("Growth Specialist", "Create positioning, content and go-to-market deliverables."),
 "Operations": ("Business Operations Specialist", "Coordinate process, risks and operational deliverables."),
}

class AgentRuntime:
    def __init__(self):
        self.provider = LLMProvider()

    def _monthly_spend(self, db: Session, employee_id: int) -> float:
        now = datetime.now(timezone.utc)
        month_start = datetime(now.year, now.month, 1, tzinfo=timezone.utc)
        runs = db.query(AgentRun).filter(AgentRun.employee_id == employee_id, AgentRun.created_at >= month_start).all()
        return sum(float(r.cost_usd or 0) for r in runs)

    def _get_or_hire(self, db: Session, department: str) -> Employee:
        employee = db.query(Employee).filter(Employee.department == department, Employee.active.is_(True)).order_by(Employee.created_at.asc()).first()
        if employee:
            return employee
        role, _ = DEPARTMENTS[department]
        employee = Employee(name=f"{department} Agent", role=role, department=department,
            model=settings.openai_model, monthly_budget_usd=settings.default_employee_monthly_budget_usd,
            permissions=json.dumps(["read", "plan", "code", "test"]))
        db.add(employee)
        db.flush()
        db.add(AuditLog(actor="department_manager", action="dynamic_hire", resource_type="employee",
            resource_id=str(employee.id), details=json.dumps({"department": department, "role": role})))
        db.flush()
        return employee

    async def execute_item(self, db: Session, task_id: int, goal: str, item: dict, remaining_budget: float) -> dict:
        department = item["department"]
        employee = self._get_or_hire(db, department)
        spent = self._monthly_spend(db, employee.id)
        employee_remaining = max(0.0, float(employee.monthly_budget_usd) - spent)
        if employee_remaining <= 0:
            return {"status": "blocked", "error": "Employee monthly budget exhausted.", "employee_id": employee.id, "cost_usd": 0.0}
        remaining_budget = min(remaining_budget, employee_remaining)
        if "plan" not in json.loads(employee.permissions):
            return {"status": "blocked", "error": "Employee lacks plan permission.", "employee_id": employee.id, "cost_usd": 0.0}
        run = AgentRun(task_id=task_id, employee_id=employee.id, department=department, status="running")
        db.add(run); db.flush()
        try:
            result, usage = await self.provider.execute(goal, item, employee.model, settings.max_agent_output_tokens)
            input_tokens = int(usage.get("input_tokens", 0))
            output_tokens = int(usage.get("output_tokens", 0))
            cost = (input_tokens * settings.input_cost_per_million_tokens + output_tokens * settings.output_cost_per_million_tokens) / 1_000_000
            if cost > remaining_budget:
                run.status = "blocked"
                run.error = "Task budget limit reached; result was not accepted."
                run.input_tokens = input_tokens
                run.output_tokens = output_tokens
                run.cost_usd = cost
                db.flush()
                return {"status": "blocked", "error": run.error, "employee_id": employee.id, "cost_usd": cost}
            run.status = "completed"
            run.input_tokens = input_tokens
            run.output_tokens = output_tokens
            run.cost_usd = cost
            run.result = result[:20000]
            run.completed_at = datetime.now(timezone.utc)
            db.add(AuditLog(actor=f"employee:{employee.id}", action="execute_work_item", resource_type="task",
                resource_id=str(task_id), details=json.dumps({"department": department, "tokens": input_tokens + output_tokens, "cost_usd": cost})))
            db.flush()
            return {"status": "completed", "result": run.result, "employee_id": employee.id, "employee_name": employee.name,
                    "run_id": run.id, "input_tokens": input_tokens, "output_tokens": output_tokens, "cost_usd": cost}
        except Exception as exc:
            run.status = "failed"
            run.error = type(exc).__name__
            run.completed_at = datetime.now(timezone.utc)
            db.flush()
            return {"status": "failed", "error": run.error, "employee_id": employee.id, "cost_usd": 0.0}
