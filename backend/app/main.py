import json
from contextlib import asynccontextmanager
from fastapi import FastAPI, Depends, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session
from app.config import settings
from app.database import Base, engine, get_db
from app.models import Task, Employee
from app.schemas import TaskCreate, TaskStatusUpdate, WorkItemStatusUpdate, EmployeeCreate, EmployeeUpdate
from app.agents.ceo import CEOAgent

DEPARTMENTS = [
    {"name": "Research", "manager": "Research Manager", "purpose": "Research, requirements and analysis"},
    {"name": "Development", "manager": "Development Manager", "purpose": "Application and software development"},
    {"name": "QA", "manager": "QA Manager", "purpose": "Testing, quality and acceptance checks"},
    {"name": "DevOps", "manager": "DevOps Manager", "purpose": "Build, infrastructure and deployment planning"},
    {"name": "Marketing", "manager": "Marketing Manager", "purpose": "Positioning, content and growth"},
    {"name": "Operations", "manager": "Operations Manager", "purpose": "Business operations and coordination"},
]

@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)
    yield

app = FastAPI(title=settings.app_name, version="0.2.0", lifespan=lifespan)
app.add_middleware(CORSMiddleware, allow_origins=[o.strip() for o in settings.cors_origins.split(",")],
                   allow_credentials=True, allow_methods=["*"], allow_headers=["*"])
ceo = CEOAgent()

def serialize_task(task: Task) -> dict:
    return {"id": task.id, "title": task.title, "goal": task.goal, "status": task.status,
            "plan": json.loads(task.plan_json), "created_at": task.created_at}

def serialize_employee(employee: Employee) -> dict:
    return {"id": employee.id, "name": employee.name, "role": employee.role,
            "department": employee.department, "model": employee.model,
            "monthly_budget_usd": employee.monthly_budget_usd,
            "permissions": json.loads(employee.permissions), "active": employee.active,
            "created_at": employee.created_at}

@app.get("/health")
def health():
    return {"status": "ok", "service": "ai-company-builder", "version": "0.2.0"}

@app.get("/api/config")
def get_config():
    configured = settings.llm_provider.lower() == "openai" and bool(settings.openai_api_key)
    return {"provider": settings.llm_provider.lower(), "model": settings.openai_model if settings.llm_provider.lower() == "openai" else settings.ollama_model,
            "configured": configured, "execution_mode": "planning_only"}

@app.get("/api/departments")
def list_departments(db: Session = Depends(get_db)):
    result = []
    for dept in DEPARTMENTS:
        members = db.query(Employee).filter(Employee.department == dept["name"]).all()
        result.append({**dept, "employee_count": len(members), "active_count": sum(1 for m in members if m.active)})
    return result

@app.get("/api/employees")
def list_employees(department: str | None = None, db: Session = Depends(get_db)):
    query = db.query(Employee)
    if department:
        query = query.filter(Employee.department == department)
    return [serialize_employee(e) for e in query.order_by(Employee.created_at.desc()).all()]

@app.post("/api/employees", status_code=201)
def create_employee(payload: EmployeeCreate, db: Session = Depends(get_db)):
    employee = Employee(name=payload.name, role=payload.role, department=payload.department,
                        model=payload.model, monthly_budget_usd=payload.monthly_budget_usd,
                        permissions=json.dumps(payload.permissions))
    db.add(employee); db.commit(); db.refresh(employee)
    return serialize_employee(employee)

@app.patch("/api/employees/{employee_id}")
def update_employee(employee_id: int, payload: EmployeeUpdate, db: Session = Depends(get_db)):
    employee = db.get(Employee, employee_id)
    if employee is None:
        raise HTTPException(status_code=404, detail="Employee not found")
    if payload.active is not None: employee.active = payload.active
    if payload.monthly_budget_usd is not None: employee.monthly_budget_usd = payload.monthly_budget_usd
    db.commit(); db.refresh(employee)
    return serialize_employee(employee)

@app.delete("/api/employees/{employee_id}", status_code=204)
def delete_employee(employee_id: int, db: Session = Depends(get_db)):
    employee = db.get(Employee, employee_id)
    if employee is None: raise HTTPException(status_code=404, detail="Employee not found")
    db.delete(employee); db.commit()

@app.post("/api/tasks", status_code=201)
async def create_task(payload: TaskCreate, db: Session = Depends(get_db)):
    try:
        plan = await ceo.create_plan(payload.goal)
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"CEO planning failed: {type(exc).__name__}")
    task = Task(title=plan["title"], goal=payload.goal, status="planned", plan_json=json.dumps(plan["items"]))
    db.add(task); db.commit(); db.refresh(task)
    return serialize_task(task)

@app.get("/api/tasks")
def list_tasks(db: Session = Depends(get_db)):
    return [serialize_task(t) for t in db.query(Task).order_by(Task.created_at.desc()).limit(100).all()]

@app.get("/api/tasks/{task_id}")
def get_task(task_id: int, db: Session = Depends(get_db)):
    task = db.get(Task, task_id)
    if task is None: raise HTTPException(status_code=404, detail="Task not found")
    return serialize_task(task)

@app.patch("/api/tasks/{task_id}/status")
def update_task_status(task_id: int, payload: TaskStatusUpdate, db: Session = Depends(get_db)):
    task = db.get(Task, task_id)
    if task is None: raise HTTPException(status_code=404, detail="Task not found")
    task.status = payload.status; db.commit(); db.refresh(task)
    return serialize_task(task)

@app.patch("/api/tasks/{task_id}/work-items/{item_index}/status")
def update_work_item_status(task_id: int, item_index: int, payload: WorkItemStatusUpdate, db: Session = Depends(get_db)):
    task = db.get(Task, task_id)
    if task is None: raise HTTPException(status_code=404, detail="Task not found")
    items = json.loads(task.plan_json)
    if item_index < 0 or item_index >= len(items): raise HTTPException(status_code=404, detail="Work item not found")
    items[item_index]["status"] = payload.status
    task.plan_json = json.dumps(items)
    if items and all(item.get("status") == "completed" for item in items): task.status = "completed"
    elif any(item.get("status") == "in_progress" for item in items): task.status = "in_progress"
    elif any(item.get("status") == "review" for item in items): task.status = "review"
    elif any(item.get("status") == "blocked" for item in items): task.status = "blocked"
    else: task.status = "planned"
    db.commit(); db.refresh(task)
    return serialize_task(task)
