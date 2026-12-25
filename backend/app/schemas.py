from datetime import datetime
from typing import Literal
from pydantic import BaseModel, Field

class TaskCreate(BaseModel):
    goal: str = Field(min_length=8, max_length=5000)

class WorkItem(BaseModel):
    department: str
    title: str
    description: str
    status: str = "queued"

class TaskStatusUpdate(BaseModel):
    status: Literal["planned", "in_progress", "review", "completed", "blocked"]

class WorkItemStatusUpdate(BaseModel):
    status: Literal["queued", "in_progress", "review", "completed", "blocked"]

class EmployeeCreate(BaseModel):
    name: str = Field(min_length=2, max_length=100)
    role: str = Field(min_length=2, max_length=120)
    department: Literal["Research", "Development", "QA", "DevOps", "Marketing", "Operations"]
    model: str = Field(default="gpt-4o-mini", max_length=80)
    monthly_budget_usd: float = Field(default=5.0, ge=0, le=500)
    permissions: list[Literal["read", "plan", "code", "test", "github_read"]] = ["read", "plan"]

class EmployeeUpdate(BaseModel):
    active: bool | None = None
    monthly_budget_usd: float | None = Field(default=None, ge=0, le=500)

class ExecuteTaskRequest(BaseModel):
    max_budget_usd: float | None = Field(default=None, gt=0, le=25)
    dry_run: bool = False

class ApprovalCreate(BaseModel):
    action: str = Field(min_length=2, max_length=80)
    description: str = Field(min_length=5, max_length=3000)
    task_id: int | None = None

class ApprovalDecision(BaseModel):
    status: Literal["approved", "rejected"]
    decision_note: str = Field(default="", max_length=2000)

class TaskResponse(BaseModel):
    id: int
    title: str
    goal: str
    status: str
    plan: list[WorkItem]
    created_at: datetime
    model_config = {"from_attributes": True}
