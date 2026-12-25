import json
from datetime import datetime, timezone
import pytest
from app.agents.providers import LLMProvider
from app.agents.runtime import AgentRuntime
from app.models import Employee, AgentRun

def test_planner_fallback_returns_valid_departments():
    plan = LLMProvider()._fallback("Build a small customer portal")
    assert plan["title"] == "Build a small customer portal"
    assert 2 <= len(plan["items"]) <= 6
    assert {item["department"] for item in plan["items"]} <= {"Research", "Development", "QA", "DevOps", "Marketing", "Operations"}

def test_dynamic_hire_creates_scoped_employee(db_session):
    employee = AgentRuntime()._get_or_hire(db_session, "Development")
    assert employee.id is not None
    assert employee.department == "Development"
    assert "plan" in json.loads(employee.permissions)
    assert db_session.query(Employee).filter_by(department="Development").count() == 1

def test_runtime_monthly_spend_aggregates_agent_runs(db_session):
    employee = Employee(name="Budget Worker", role="Tester", department="QA",
                        model="gpt-4o-mini", monthly_budget_usd=2.0,
                        permissions='["read","plan"]', active=True)
    db_session.add(employee)
    db_session.flush()
    db_session.add_all([
        AgentRun(task_id=1, employee_id=employee.id, department="QA", status="completed",
                 input_tokens=100, output_tokens=100, cost_usd=0.25, result="one"),
        AgentRun(task_id=1, employee_id=employee.id, department="QA", status="completed",
                 input_tokens=100, output_tokens=100, cost_usd=0.15, result="two"),
    ])
    db_session.commit()
    assert AgentRuntime()._monthly_spend(db_session, employee.id) == pytest.approx(0.4)

def test_employee_budget_schema_rejects_negative_budget():
    from app.schemas import EmployeeCreate
    with pytest.raises(Exception):
        EmployeeCreate(name="Bad Budget", role="Worker", department="QA", monthly_budget_usd=-1)
