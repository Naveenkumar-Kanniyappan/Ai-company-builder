from datetime import datetime
from pydantic import BaseModel, Field

class TaskCreate(BaseModel):
    goal: str = Field(min_length=8, max_length=5000)

class WorkItem(BaseModel):
    department: str
    title: str
    description: str
    status: str = "queued"

class TaskResponse(BaseModel):
    id: int
    title: str
    goal: str
    status: str
    plan: list[WorkItem]
    created_at: datetime

    model_config = {"from_attributes": True}
